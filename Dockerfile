FROM ollama/ollama:latest

# Puerto estándar de la API de Ollama
EXPOSE 11434

# Volumen persistente para los modelos descargados (evita re-pull en cada arranque)
VOLUME ["/root/.ollama"]

ENTRYPOINT ["ollama", "serve"]
