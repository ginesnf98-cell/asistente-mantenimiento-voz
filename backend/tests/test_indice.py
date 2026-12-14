from asistente.boveda import leer_boveda
from asistente.indice import Indice, tokens


def indice(boveda):
    return Indice(leer_boveda(boveda))


def test_tokens_sin_tildes_ni_plurales():
    assert tokens("Los Rodamientos de los motores") == ["rodamiento", "motor"]
    assert "lubricacion" in tokens("Lubricación")


def test_la_mejor_nota_sale_primero(boveda):
    r = indice(boveda).buscar("el compresor se para por alta temperatura")
    assert r[0].fragmento.nota == "Compresor de tornillo"
    assert r[0].fragmento.seccion == "Parada por alta temperatura"


def test_el_grafo_trae_notas_enlazadas(boveda):
    r = indice(boveda).buscar("sobretensión en el bus de continua al frenar", k=8)
    notas = {x.fragmento.nota: x for x in r}
    assert "Variador de frecuencia" in notas and notas["Variador de frecuencia"].via is None
    llegadas_por_grafo = [x for x in r if x.via == "Variador de frecuencia"]
    assert llegadas_por_grafo, "debería traer vecinas del variador"


def test_sin_coincidencias_devuelve_vacio(boveda):
    assert indice(boveda).buscar("receta de paella valenciana") == []
    assert indice(boveda).buscar("") == []


def test_grafo_para_el_frontend(boveda):
    g = indice(boveda).grafo()
    assert len(g["nodos"]) == 11
    assert {"a": "Compresor de tornillo", "b": "Lubricación"} in g["aristas"]
