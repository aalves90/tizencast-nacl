// Teste: vídeo pelo reprodutor da própria TV, em baixo atraso, sem o programa desenhar cada quadro.
#ifndef TIZENCAST_TVPLAYER_HPP
#define TIZENCAST_TVPLAYER_HPP

#include <stdint.h>
#include <string>

#include "ppapi/cpp/instance_handle.h"

namespace tvplayer {
// false nas TVs sem o reprodutor de baixo atraso
bool Supported();
// Só chamar de uma thread que não seja a principal (as chamadas esperam a resposta da TV).
// Em caso de falha devolve false e diz em "error" o passo que não passou.
bool Start(const pp::InstanceHandle& instance, int width, int height, int fps, int viewWidth, int viewHeight, std::string* error);
// Devolve 0 se a TV aceitou o quadro, senão o código do erro. "refused" conta as recusas de primeira.
int32_t Submit(const void* data, uint32_t size, bool keyFrame, uint32_t* refused);
void Stop();
bool Active();
}

#endif
