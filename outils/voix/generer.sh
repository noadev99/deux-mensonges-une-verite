#!/bin/zsh
# Enregistre les voix manquantes (gratuit, sur ce Mac, rien n'est envoyé en ligne).
# Première fois : installe l'outil et télécharge les modèles (environ 6,7 Go) dans .voix/, ignoré par git.
set -e
cd "${0:A:h}/../.."
export UV_PYTHON_INSTALL_DIR=$PWD/.voix/python UV_CACHE_DIR=$PWD/.voix/cache HF_HOME=$PWD/.voix/modeles HF_HUB_DISABLE_TELEMETRY=1
[ -x .voix/uv/bin/uv ] || { python3 -m venv .voix/uv; .voix/uv/bin/pip -q install uv; }
[ -x .voix/env/bin/python ] || { .voix/uv/bin/uv venv -q --python 3.12 .voix/env; .voix/uv/bin/uv pip install -q --python .voix/env/bin/python mlx-audio==0.6.13 mlx-whisper==0.4.3 soundfile numpy; }
exec .voix/env/bin/python outils/voix/generer.py "$@"
