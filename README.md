<p align="center"><img src="docs/portada.png" width="100%" alt="Asistente de mantenimiento por voz: un pulsador amarillo de máquina con un micrófono y las notas citadas como placas"></p>

# Asistente de mantenimiento por voz

**Pregúntale en voz alta a tus notas de Obsidian.** Un técnico pulsa un botón, pregunta «¿por qué salta sobretensión en el variador al frenar?» y el asistente busca en la bóveda, sigue los enlaces entre notas como en la vista de grafo, responde con Claude citando de qué nota sale cada dato y lo dice en voz alta con ElevenLabs.

*English summary: a voice assistant for industrial maintenance. Your Obsidian vault is the index: BM25 search over note sections plus expansion through the `[[wikilink]]` graph. Claude answers only from the retrieved notes and cites them; citations to notes that don't exist are stripped by code. ElevenLabs Scribe transcribes the question and ElevenLabs TTS speaks the answer. FastAPI backend, React + TypeScript frontend.*

![Interfaz del asistente](docs/captura.png)
<sub>Interfaz con la bóveda de ejemplo: pulsador iluminado (o barra espaciadora), pilotos de estado, citas como placas y la red de notas como un sinóptico. La respuesta y el estado de la captura están simulados (sin claves de API).</sub>

## Por qué

En una planta, la información para resolver una avería está repartida: el manual del variador, la nota del motor que mueve y el procedimiento de bloqueo. Quien sabe dónde mirar tarda minutos; quien no, puede tardar una hora. Obsidian ya guarda ese conocimiento enlazado. Este asistente lo hace consultable con las manos ocupadas y sin apartar la vista de la máquina.

## Cómo funciona

```mermaid
flowchart LR
    M["Micrófono<br/>(navegador)"] --> STT["ElevenLabs Scribe<br/>voz → texto"]
    STT --> B["BM25 sobre las secciones<br/>de las notas"]
    B --> G["Grafo de enlaces [[...]]<br/>trae las notas vecinas"]
    G --> C["Claude<br/>responde solo con esas notas<br/>y cita cada una"]
    C --> V{"¿Las citas son<br/>notas reales?"}
    V -- "no" --> X["Se quitan"]
    V -- "sí" --> TTS["ElevenLabs<br/>texto → voz"]
    X --> TTS
    TTS --> A["Altavoz + respuesta en pantalla<br/>con la red de notas usada"]
```

- **Obsidian como índice.** Lee la bóveda tal cual: notas, encabezados, etiquetas y enlaces `[[Nota]]`, `[[Nota|alias]]` y `![[incrustadas]]`. Cada nota se trocea por encabezados para responder con la sección justa.
- **Búsqueda local y gratuita.** BM25 en español (sin tildes y con plurales simples) más un paso por el grafo: las notas enlazadas con las mejores reciben parte de su puntuación. Preguntar por una sobretensión del variador también trae el procedimiento de bloqueo y el motor, aunque no usen las mismas palabras. No hace falta ningún modelo de embeddings.
- **Respuestas pensadas para el oído.** De dos a cinco frases. Si la intervención lo requiere y la bóveda lo tiene, recuerda primero el bloqueo y etiquetado.
- **Nada inventado.** Claude solo recibe las notas encontradas y debe citarlas. Si cita una nota que no existe, el código la elimina antes de mostrarla o leerla.
- **La red en pantalla.** Se ven las notas usadas: en amarillo las que encontró la búsqueda y con borde azul las que llegaron siguiendo un enlace.

## Puesta en marcha

Necesitas Python 3.10+, Node 18+ y claves de [Anthropic](https://console.anthropic.com) y [ElevenLabs](https://elevenlabs.io).

```bash
git clone https://github.com/ginesnf98-cell/asistente-mantenimiento-voz.git
cd asistente-mantenimiento-voz
cp .env.example .env              # tus claves y, si quieres, la ruta de tu bóveda (BOVEDA=...)

cd frontend && npm install && npm run build && cd ..
cd backend && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn asistente.api:app --port 8000
```

Abre http://localhost:8000, pulsa el botón y pregunta. Para desarrollar el frontend con recarga en caliente: `npm run dev` en `frontend/` (el proxy manda `/api` al puerto 8000).

Sin voz y sin navegador:

```bash
cd backend
python -m asistente "el sensor no detecta la pieza y el PLC no ve la entrada"
python -m pytest        # 17 tests, sin red ni claves
```

Sin `ANTHROPIC_API_KEY`, el modo terminal muestra solo lo que encuentra el índice, útil para ajustar la bóveda.

## API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/salud` | Notas y fragmentos indexados, si hay IA y voz |
| GET | `/api/grafo` | Nodos y enlaces de la bóveda |
| POST | `/api/preguntar` | `{"texto": "..."}` → respuesta, fuentes y audio MP3 en base64 |
| POST | `/api/voz` | Audio del micrófono → transcripción, respuesta, fuentes y audio |
| POST | `/api/reindexar` | Vuelve a leer la bóveda |

## Estructura

| Ruta | Qué hay |
|---|---|
| `backend/asistente/boveda.py` | Lectura de la bóveda: frontmatter, etiquetas, enlaces y secciones |
| `backend/asistente/indice.py` | BM25 y expansión por el grafo de enlaces |
| `backend/asistente/respuesta.py` | Llamada a Claude, verificación de citas y texto para la voz |
| `backend/asistente/voz.py` | ElevenLabs: voz a texto (Scribe) y texto a voz |
| `backend/asistente/api.py` | API FastAPI; sirve también el frontend compilado |
| `frontend/src/` | React + TypeScript: botón de voz, conversación y red de notas |
| `boveda-ejemplo/` | 11 notas genéricas de mantenimiento enlazadas entre sí |

## Límites

- La bóveda de ejemplo es genérica y didáctica: manda siempre el manual del fabricante y el procedimiento de tu planta.
- BM25 depende de las palabras. Si una nota usa términos muy distintos a los de la pregunta, solo llegará si está enlazada con una que sí casa. Un índice de embeddings sería el siguiente paso.
- La voz es por turnos (pulsar, hablar, escuchar), no una conversación continua.

## Autor

Ginés Navarro Falomir · técnico de mantenimiento industrial e IA aplicada · [LinkedIn](https://www.linkedin.com/in/ginés-navarro-falomir-39b912292)
