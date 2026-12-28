#include "tvplayer.hpp"

#include <memory>
#include <sstream>
#include <unistd.h>

#include "nacl_player/error_codes.h"
#include "nacl_player/es_data_source.h"
#include "nacl_player/media_player.h"
#include "ppapi/c/samsung/ppb_media_player_samsung.h"
#include "ppapi/cpp/instance_handle.h"
#include "ppapi/cpp/message_loop.h"
#include "ppapi/cpp/module.h"

using namespace Samsung::NaClPlayer;

namespace tvplayer {

static std::unique_ptr<pp::MessageLoop> s_Loop;
static std::unique_ptr<MediaPlayer> s_Player;
static std::unique_ptr<ESDataSource> s_Source;
static std::unique_ptr<VideoElementaryStream> s_Stream;
static double s_FrameSeconds;
static uint32_t s_Frames;

static bool Check(int32_t code, const char* step, std::string* error) {
    if (code == 0) return true;
    std::ostringstream ss;
    ss << step << " " << code;
    *error = ss.str();
    Stop();
    return false;
}

// o baixo atraso só existe a partir da versão 1.2
bool Supported() {
    return pp::Module::Get()->GetBrowserInterface(PPB_MEDIAPLAYER_SAMSUNG_INTERFACE_1_2) != NULL;
}

bool Start(const pp::InstanceHandle& instance, int width, int height, int fps, int viewWidth, int viewHeight, std::string* error) {
    Stop();
    s_FrameSeconds = 1.0 / (fps > 0 ? fps : 30);
    s_Frames = 0;
    if (!Supported()) {
        *error = "não existe nesta TV";
        return false;
    }
    // a TV só cria o stream numa thread com fila de mensagens (senão devolve -9)
    if (pp::MessageLoop::GetCurrent().is_null()) {
        s_Loop.reset(new pp::MessageLoop(instance));
        int32_t attached = s_Loop->AttachToCurrentThread();
        if (!Check(attached, "fila", error)) return false;
    }
    s_Player.reset(new MediaPlayer(MediaPlayer::BindPlayerToDisplay, MediaPlayer::MediaPlayerModeLowLatency));
    if (!*s_Player) {
        *error = "criar";
        Stop();
        return false;
    }
    s_Source.reset(new ESDataSource());
    s_Stream.reset(new VideoElementaryStream());
    if (!Check(s_Source->AddStream(*s_Stream), "stream", error)) return false;
    s_Stream->SetVideoCodecType(VIDEOCODEC_TYPE_H264);
    s_Stream->SetVideoCodecProfile(VIDEOCODEC_PROFILE_H264_HIGH);
    s_Stream->SetVideoFrameFormat(VIDEOFRAME_FORMAT_YV12);
    s_Stream->SetVideoFrameSize(Size(width, height));
    s_Stream->SetFrameRate(Rational(fps, 1));
    if (!Check(s_Stream->InitializeDone(), "configurar", error)) return false;
    if (!Check(s_Player->AttachDataSource(*s_Source), "ligar", error)) return false;
    if (viewWidth > 0 && viewHeight > 0) {
        // sem retângulo a TV usa a área toda; se recusar, segue assim
        s_Player->SetDisplayRect(Rect(0, 0, viewWidth, viewHeight));
    }
    if (!Check(s_Player->Play(), "tocar", error)) return false;
    return true;
}

int32_t Submit(const void* data, uint32_t size, bool keyFrame, uint32_t* refused) {
    if (!s_Stream) return -2;
    ESPacket packet;
    packet.pts = packet.dts = s_Frames * s_FrameSeconds;
    packet.duration = s_FrameSeconds;
    packet.is_key_frame = keyFrame;
    packet.size = size;
    packet.buffer = data;
    s_Frames++;
    int32_t code = s_Stream->AppendPacket(packet);
    if (code == 0) return 0;
    (*refused)++;
    // reprodutor cheio: espera abrir espaço (até 100 ms) em vez de perder o quadro e pedir tudo de novo
    for (int tries = 0; code == ErrorCodes::BufferFull && tries < 50; tries++) {
        usleep(2000);
        code = s_Stream->AppendPacket(packet);
    }
    return code;
}

void Stop() {
    // soltar os objetos encerra a reprodução sem precisar esperar a TV
    s_Player.reset();
    s_Stream.reset();
    s_Source.reset();
}

bool Active() {
    return s_Stream && s_Player;
}

}
