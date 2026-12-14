"""La respuesta: Claude contesta solo con lo que hay en las notas y cita de dónde sale."""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .indice import Indice, Resultado

SISTEMA = """Eres un asistente de mantenimiento industrial que responde por voz a un técnico en planta.

Reglas:
- Responde SOLO con la información de las notas que te paso. Si las notas no lo cubren, dilo en una frase
  y sugiere qué nota habría que escribir. No completes con conocimiento general.
- Respuesta corta para ser escuchada: 2-5 frases, máximo 90 palabras, sin listas largas ni tablas.
- Si la respuesta implica intervenir en una máquina y las notas incluyen el procedimiento de bloqueo
  (bloqueo y etiquetado, LOTO), recuérdalo al principio.
- Cita las notas que uses con el formato [[Título de la nota]] al final de la frase que las usa.
- Responde en el idioma de la pregunta."""

CITA = re.compile(r"\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]")


@dataclass
class Respuesta:
    texto: str                                   # con las citas [[...]], para la pantalla
    hablado: str                                 # sin citas, para la voz
    fuentes: list[dict] = field(default_factory=list)
    citas_invalidas: list[str] = field(default_factory=list)


def _contexto(resultados: list[Resultado]) -> str:
    partes = []
    for r in resultados:
        f = r.fragmento
        cabecera = f"[[{f.nota}]]" + (f" › {f.seccion}" if f.seccion else "")
        if r.via:
            cabecera += f"  (enlazada desde [[{r.via}]])"
        partes.append(f"{cabecera}\n{f.texto}")
    return "\n\n---\n\n".join(partes)


def limpiar_para_voz(texto: str) -> str:
    t = CITA.sub("", texto)
    t = re.sub(r"[*_`#>]", "", t)
    return re.sub(r"\s+([.,;:])", r"\1", re.sub(r"[ \t]+", " ", t)).strip()


def responder(pregunta: str, indice: Indice, cliente, modelo: str, k: int = 5) -> Respuesta:
    resultados = indice.buscar(pregunta, k=k)
    fuentes = [{"nota": r.fragmento.nota, "seccion": r.fragmento.seccion,
                "via": r.via, "puntuacion": round(r.puntuacion, 3)} for r in resultados]
    if not resultados:
        texto = "No encuentro nada sobre eso en las notas. Habría que escribir una nota que lo cubra."
        return Respuesta(texto, texto, [])

    mensaje = f"Notas encontradas:\n\n{_contexto(resultados)}\n\nPregunta del técnico: {pregunta}"
    r = cliente.messages.create(model=modelo, max_tokens=400, system=SISTEMA,
                                messages=[{"role": "user", "content": mensaje}])
    texto = "".join(b.text for b in r.content if getattr(b, "type", "text") == "text").strip()

    # Las citas tienen que ser notas que existen de verdad
    invalidas = sorted({c.strip() for c in CITA.findall(texto)} - set(indice.notas))
    for c in invalidas:
        texto = re.sub(r"\[\[" + re.escape(c) + r"(?:[#|][^\]]*)?\]\]", "", texto)
    return Respuesta(texto=texto.strip(), hablado=limpiar_para_voz(texto), fuentes=fuentes,
                     citas_invalidas=invalidas)
