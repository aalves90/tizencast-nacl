#include "moonlight.hpp"

#include <sstream>

#define MAX_CHANNEL_COUNT 2
#define FRAME_SIZE 240

// Reserva de som, em blocos de 5 ms. Os pacotes chegam aos soluços: com só 40 ms o som picotava.
// Começa a tocar com START guardados; se passar de MAX, pula os antigos para o atraso não crescer.
#define CIRCULAR_BUFFER_SIZE 32
#define AUDIO_START 8
#define AUDIO_MAX 20

// This code uses volatiles for synchronization between the producer and consumer side. This is
// only safe because this code executes under very specific conditions, namely that the framework
// ensures AudioPlayerSampleCallback and AudDecDecodeAndPlaySample are each only active on one thread
// at a time.

static short s_CircularBuffer[CIRCULAR_BUFFER_SIZE][FRAME_SIZE * MAX_CHANNEL_COUNT];
static int s_ReadIndex;
static int s_WriteIndex;
static bool s_Filling; // esvaziou: junta a reserva de novo antes de voltar a tocar

// Contadores para o diagnóstico de som (lidos e zerados a cada segundo)
static uint32_t s_AudRecv, s_AudDecoded, s_AudCallbacks, s_AudPlayed, s_AudPeak;
static int s_AudLastError, s_AudOutputOk;

void AudioStatsAppend(std::ostringstream& ss) {
    ss << ",\"aRecv\":" << __sync_lock_test_and_set(&s_AudRecv, 0)
       << ",\"aDec\":" << __sync_lock_test_and_set(&s_AudDecoded, 0)
       << ",\"aCb\":" << __sync_lock_test_and_set(&s_AudCallbacks, 0)
       << ",\"aPlay\":" << __sync_lock_test_and_set(&s_AudPlayed, 0)
       << ",\"aPeak\":" << __sync_lock_test_and_set(&s_AudPeak, 0)
       << ",\"aErr\":" << s_AudLastError
       << ",\"aOut\":" << s_AudOutputOk;
}

static void AudioPlayerSampleCallback(void* samples, uint32_t buffer_size, void* data) {
    // It should only ask us for complete buffers
    assert(buffer_size == FRAME_SIZE * MAX_CHANNEL_COUNT * sizeof(short));
        
    __sync_fetch_and_add(&s_AudCallbacks, 1);

    // Só esta função mexe no índice de leitura
    int queued = (s_WriteIndex - s_ReadIndex + CIRCULAR_BUFFER_SIZE) % CIRCULAR_BUFFER_SIZE;
    if (queued > AUDIO_MAX) {
        s_ReadIndex = (s_ReadIndex + queued - AUDIO_START) % CIRCULAR_BUFFER_SIZE;
        queued = AUDIO_START;
    }
    if (queued == 0) s_Filling = true;
    else if (queued >= AUDIO_START) s_Filling = false;

    if (!s_Filling) {
        memcpy(samples, s_CircularBuffer[s_ReadIndex], buffer_size);
        __sync_fetch_and_add(&s_AudPlayed, 1);
        
        // Use a full memory barrier to ensure the circular buffer is read before incrementing the index
        __sync_synchronize();
        
        // This can race with the reader in the AudDecDecodeAndPlaySample function. This is
        // not a problem because at worst, it just won't see that we've consumed this sample yet.
        s_ReadIndex = (s_ReadIndex + 1) % CIRCULAR_BUFFER_SIZE;
    }
    else {
        memset(samples, 0, buffer_size);
    }
}

int MoonlightInstance::AudDecInit(int audioConfiguration, POPUS_MULTISTREAM_CONFIGURATION opusConfig, void* context, int flags) {
    int rc;

    // Reset the ring buffer to empty
    s_ReadIndex = s_WriteIndex = 0;
    s_Filling = true;
    
    g_Instance->m_OpusDecoder = opus_multistream_decoder_create(opusConfig->sampleRate,
                                                                opusConfig->channelCount,
                                                                opusConfig->streams,
                                                                opusConfig->coupledStreams,
                                                                opusConfig->mapping,
                                                                &rc);
    
    g_Instance->m_AudioPlayer = pp::Audio(g_Instance, pp::AudioConfig(g_Instance, PP_AUDIOSAMPLERATE_48000, FRAME_SIZE),
                                          AudioPlayerSampleCallback, NULL);
    
    s_AudRecv = s_AudDecoded = s_AudCallbacks = s_AudPlayed = s_AudPeak = 0;
    s_AudLastError = rc;

    // Start playback now
    s_AudOutputOk = !g_Instance->m_AudioPlayer.is_null() && g_Instance->m_AudioPlayer.StartPlayback() ? 1 : 0;
    
    return 0;
}

void MoonlightInstance::AudDecCleanup(void) {
    // Stop playback
    g_Instance->m_AudioPlayer.StopPlayback();
    
    if (g_Instance->m_OpusDecoder) {
        opus_multistream_decoder_destroy(g_Instance->m_OpusDecoder);
    }
}

void MoonlightInstance::AudDecDecodeAndPlaySample(char* sampleData, int sampleLength) {
    int decodeLen;

    __sync_fetch_and_add(&s_AudRecv, 1);

    // Check if there is space for this sample in the buffer. Again, this can race
    // but in the worst case, we'll not see the sample callback having consumed a sample.
    if (((s_WriteIndex + 1) % CIRCULAR_BUFFER_SIZE) == s_ReadIndex) {
        return;
    }
    
    decodeLen = opus_multistream_decode(g_Instance->m_OpusDecoder, (unsigned char *)sampleData, sampleLength,
                                        s_CircularBuffer[s_WriteIndex], FRAME_SIZE, 0);
    if (decodeLen < 0) {
        s_AudLastError = decodeLen;
    }
    if (decodeLen > 0) {
        uint32_t peak = 0;
        for (int i = 0; i < decodeLen * MAX_CHANNEL_COUNT; i++) {
            int v = s_CircularBuffer[s_WriteIndex][i];
            if (v < 0) v = -v;
            if ((uint32_t)v > peak) peak = v;
        }
        if (peak > s_AudPeak) s_AudPeak = peak;
        __sync_fetch_and_add(&s_AudDecoded, 1);

        // Use a full memory barrier to ensure the circular buffer is written before incrementing the index
        __sync_synchronize();
        
        // This can race with the reader in the sample callback, however this is a benign
        // race since we'll either read the original value of s_WriteIndex (which is safe,
        // we just won't consider this sample) or the new value of s_WriteIndex
        s_WriteIndex = (s_WriteIndex + 1) % CIRCULAR_BUFFER_SIZE;
    }
}

AUDIO_RENDERER_CALLBACKS MoonlightInstance::s_ArCallbacks = {
    .init = MoonlightInstance::AudDecInit,
    .cleanup = MoonlightInstance::AudDecCleanup,
    .decodeAndPlaySample = MoonlightInstance::AudDecDecodeAndPlaySample,
    .capabilities = CAPABILITY_DIRECT_SUBMIT
};
