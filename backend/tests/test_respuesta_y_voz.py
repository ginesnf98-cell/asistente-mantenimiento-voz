import httpx

from asistente.boveda import leer_boveda
from asistente.indice import Indice
from asistente.respuesta import limpiar_para_voz, responder
from asistente.voz import VozElevenLabs
from conftest import ClaudeFalso


def test_quita_citas_a_notas_que_no_existen(boveda):
    claude = ClaudeFalso("Limpia el radiador [[Compresor de tornillo]] y llama al proveedor [[Nota inventada]].")
    r = responder("compresor temperatura", Indice(leer_boveda(boveda)), claude, "m")
    assert r.citas_invalidas == ["Nota inventada"]
    assert "Nota inventada" not in r.texto and "[[Compresor de tornillo]]" in r.texto
    assert "[[" not in r.hablado
    # el modelo recibió las notas encontradas como contexto
    assert "Parada por alta temperatura" in claude.llamadas[0]["messages"][0]["content"]


def test_sin_notas_no_llama_al_modelo(boveda):
    claude = ClaudeFalso("no debería usarse")
    r = responder("receta de paella", Indice(leer_boveda(boveda)), claude, "m")
    assert claude.llamadas == [] and "No encuentro" in r.texto


def test_limpiar_para_voz():
    assert limpiar_para_voz("**Ojo**: mide antes [[Variador de frecuencia]].") == "Ojo: mide antes."


def test_voz_llama_a_la_api_de_elevenlabs():
    vistas = []

    def manejar(req: httpx.Request):
        vistas.append(req)
        if req.url.path == "/v1/speech-to-text":
            return httpx.Response(200, json={"text": " hola "})
        return httpx.Response(200, content=b"ID3audio")

    cliente = httpx.Client(base_url="https://api.elevenlabs.io", transport=httpx.MockTransport(manejar))
    v = VozElevenLabs("clave", "voz1", cliente=cliente)
    assert v.transcribir(b"audio") == "hola"
    assert v.hablar("hola") == b"ID3audio"
    assert vistas[0].headers["xi-api-key"] == "clave"
    assert b"scribe_v2" in vistas[0].content
    assert vistas[1].url.path == "/v1/text-to-speech/voz1"
    assert vistas[1].url.params["output_format"] == "mp3_44100_128"
