"""Modo terminal, sin voz: python -m asistente "¿qué hago si el compresor se para por temperatura?" """
import os
import sys

from .api import RAIZ  # carga el .env
from .boveda import leer_boveda
from .indice import Indice
from .respuesta import responder


def main() -> int:
    pregunta = " ".join(sys.argv[1:]).strip()
    if not pregunta:
        print('Uso: python -m asistente "tu pregunta"')
        return 1
    indice = Indice(leer_boveda(os.getenv("BOVEDA", str(RAIZ / "boveda-ejemplo"))))
    if not os.getenv("ANTHROPIC_API_KEY"):
        print("Sin ANTHROPIC_API_KEY: muestro solo lo que encuentra el índice.\n")
        for r in indice.buscar(pregunta):
            via = f"  (vía [[{r.via}]])" if r.via else ""
            print(f"{r.puntuacion:6.2f}  [[{r.fragmento.nota}]] › {r.fragmento.seccion}{via}")
        return 0
    import anthropic
    r = responder(pregunta, indice, anthropic.Anthropic(), os.getenv("MODELO_CLAUDE", "claude-haiku-5-5"))
    print(r.texto)
    print("\nFuentes:", ", ".join(f["nota"] for f in r.fuentes))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
