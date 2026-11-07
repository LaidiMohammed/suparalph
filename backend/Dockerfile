# SupaRalph backend — image Docker pour Hugging Face Spaces (port 7860)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    SCOPE_FILE=/app/scope.txt \
    SUPARALPH_DB=/tmp/suparalph.db

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
# Scope par défaut : volontairement vide (aucune cible autorisée).
# Monter ou remplacer ce fichier avec le scope réel du lab avant le scan.
COPY scope.prod.txt ./scope.txt

# HF Spaces exécute le conteneur avec l'utilisateur 1000.
RUN useradd --create-home --uid 1000 appuser \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:7860/health', timeout=3)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
