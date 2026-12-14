from fastapi.testclient import TestClient

from asistente.api import crear_app
from conftest import ClaudeFalso, VozFalsa


def cliente(boveda, voz=True):
    app = crear_app(str(boveda), cliente_ia=ClaudeFalso("Limpia el radiador [[Compresor de tornillo]]."),
                    voz=VozFalsa() if voz else None)
    return TestClient(app)


def test_salud_y_grafo(boveda):
    c = cliente(boveda)
    assert c.get("/api/salud").json()["notas"] == 11
    assert len(c.get("/api/grafo").json()["nodos"]) == 11


def test_preguntar_devuelve_texto_fuentes_y_audio(boveda):
    r = cliente(boveda).post("/api/preguntar", json={"texto": "compresor parado por temperatura"}).json()
    assert r["fuentes"][0]["nota"] == "Compresor de tornillo"
    assert r["audio"] == "TVAz"            # base64 de b"MP3"


def test_preguntar_sin_voz_no_trae_audio(boveda):
    r = cliente(boveda, voz=False).post("/api/preguntar", json={"texto": "compresor"}).json()
    assert r["audio"] is None


def test_por_voz(boveda):
    r = cliente(boveda).post("/api/voz", files={"audio": ("p.webm", b"...", "audio/webm")}).json()
    assert r["pregunta"].startswith("¿por qué")
    assert r["fuentes"]


def test_errores(boveda):
    c = cliente(boveda, voz=False)
    assert c.post("/api/preguntar", json={"texto": "  "}).status_code == 400
    assert c.post("/api/voz", files={"audio": ("p.webm", b"...", "audio/webm")}).status_code == 503
