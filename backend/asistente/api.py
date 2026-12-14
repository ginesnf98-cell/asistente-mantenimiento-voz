"""API del asistente.

  GET  /api/salud       estado y tamaño del índice
  GET  /api/grafo       nodos y enlaces de la bóveda (para dibujar la red)
  POST /api/preguntar   {"texto": "..."}               → respuesta en texto (+ audio si hay voz)
  POST /api/voz         audio del micrófono (multipart) → transcripción + respuesta + audio
  POST /api/reindexar   vuelve a leer la bóveda
"""
from __future__ import annotations

import base64
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .boveda import leer_boveda
from .indice import Indice
from .respuesta import responder
from .voz import VozElevenLabs

RAIZ = Path(__file__).resolve().parents[2]
load_dotenv(RAIZ / ".env")


class Pregunta(BaseModel):
    texto: str
    con_audio: bool = True


def crear_app(boveda: str | None = None, cliente_ia=None, voz=None) -> FastAPI:
    app = FastAPI(title="Asistente de mantenimiento por voz")
    ruta_boveda = boveda or os.getenv("BOVEDA", str(RAIZ / "boveda-ejemplo"))
    modelo = os.getenv("MODELO_CLAUDE", "claude-haiku-5-5")
    estado = {"indice": Indice(leer_boveda(ruta_boveda))}

    if cliente_ia is None and os.getenv("ANTHROPIC_API_KEY"):
        import anthropic
        cliente_ia = anthropic.Anthropic()
    if voz is None and os.getenv("ELEVENLABS_API_KEY"):
        voz = VozElevenLabs(os.environ["ELEVENLABS_API_KEY"],
                            os.getenv("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb"))

    def _responder(texto: str, con_audio: bool) -> dict:
        if cliente_ia is None:
            raise HTTPException(503, "Falta ANTHROPIC_API_KEY en .env")
        r = responder(texto, estado["indice"], cliente_ia, modelo)
        salida = {"pregunta": texto, "respuesta": r.texto, "fuentes": r.fuentes,
                  "citas_invalidas": r.citas_invalidas, "audio": None}
        if con_audio and voz is not None and r.hablado:
            salida["audio"] = base64.b64encode(voz.hablar(r.hablado)).decode()
        return salida

    @app.get("/api/salud")
    def salud():
        ind = estado["indice"]
        return {"notas": len(ind.notas), "fragmentos": len(ind.fragmentos),
                "ia": cliente_ia is not None, "voz": voz is not None, "boveda": ruta_boveda}

    @app.get("/api/grafo")
    def grafo():
        return estado["indice"].grafo()

    @app.post("/api/preguntar")
    def preguntar(p: Pregunta):
        if not p.texto.strip():
            raise HTTPException(400, "Pregunta vacía")
        return _responder(p.texto.strip(), p.con_audio)

    @app.post("/api/voz")
    async def por_voz(audio: UploadFile = File(...)):
        if voz is None:
            raise HTTPException(503, "Falta ELEVENLABS_API_KEY en .env")
        texto = voz.transcribir(await audio.read(), audio.filename or "pregunta.webm")
        if not texto:
            raise HTTPException(422, "No se ha entendido el audio")
        return _responder(texto, True)

    @app.post("/api/reindexar")
    def reindexar():
        estado["indice"] = Indice(leer_boveda(ruta_boveda))
        return salud()

    web = RAIZ / "frontend" / "dist"
    if web.is_dir():
        app.mount("/", StaticFiles(directory=web, html=True), name="web")
    return app


app = crear_app()
