from asistente.boveda import leer_boveda, leer_nota


def test_lee_todas_las_notas_e_ignora_obsidian(boveda):
    notas = leer_boveda(boveda)
    assert len(notas) == 11
    assert all(".obsidian" not in n.ruta for n in notas.values())


def test_enlaces_etiquetas_y_fragmentos(boveda):
    n = leer_boveda(boveda)["Compresor de tornillo"]
    assert {"Motor eléctrico trifásico", "Variador de frecuencia", "Lubricación"} <= n.enlaces
    assert {"compresor", "neumática"} <= n.etiquetas
    assert "Parada por alta temperatura" in {f.seccion for f in n.fragmentos}


def test_alias_cabeceras_e_incrustados(tmp_path):
    (tmp_path / "A.md").write_text("Ver [[B|la nota B]], [[C#Sección]] y ![[D]]. #urgente\n# Uno\ntexto",
                                   encoding="utf-8")
    n = leer_nota(tmp_path / "A.md", tmp_path)
    assert n.enlaces == {"B", "C", "D"}
    assert "urgente" in n.etiquetas
    assert [f.seccion for f in n.fragmentos] == ["", "Uno"]
