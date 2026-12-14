import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
BOVEDA = ROOT.parent / "boveda-ejemplo"


class ClaudeFalso:
    def __init__(self, texto):
        self.texto, self.llamadas, self.messages = texto, [], self

    def create(self, **kw):
        self.llamadas.append(kw)
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=self.texto)])


class VozFalsa:
    def __init__(self, transcripcion="¿por qué se para el compresor por temperatura?"):
        self.transcripcion, self.hablado = transcripcion, []

    def transcribir(self, audio, nombre="a.webm", idioma="es"):
        return self.transcripcion

    def hablar(self, texto):
        self.hablado.append(texto)
        return b"MP3"


@pytest.fixture
def boveda():
    return BOVEDA
