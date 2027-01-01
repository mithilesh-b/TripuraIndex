FROM python:3.13-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-ben && rm -rf /var/lib/apt/lists/*
COPY requirements.txt requirements-browser.txt ./
RUN pip install --no-cache-dir -r requirements.txt
ARG INSTALL_BROWSER=false
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN if [ "$INSTALL_BROWSER" = "true" ]; then pip install --no-cache-dir -r requirements-browser.txt && python -m playwright install --with-deps chromium; fi
RUN useradd --create-home --uid 10001 appuser && mkdir -p /app/backend-data && chown -R appuser:appuser /app
COPY app ./app
USER appuser
EXPOSE 8000
CMD ["sh","-c","uvicorn app.main:app --host 0.0.0.0 --port 8000"]
