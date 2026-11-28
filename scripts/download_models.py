"""
Model download helper — pre-downloads all required Hugging Face models.
Run once after installation to avoid delays on first use.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.config import settings

def download_models():
    print("=" * 60)
    print("SmartQGen — Downloading AI Models")
    print("=" * 60)
    print(f"Cache directory: {settings.MODELS_CACHE_DIR}")
    print()

    models = [
        (settings.QG_MODEL_NAME, "T5 Question Generation"),
        (settings.QA_MODEL_NAME, "RoBERTa Question Answering"),
        (settings.SENTENCE_MODEL_NAME, "Sentence Transformers"),
    ]

    for model_name, description in models:
        print(f"Downloading {description}: {model_name}")
        try:
            if "t5" in model_name.lower() or "bart" in model_name.lower():
                from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
                AutoTokenizer.from_pretrained(model_name, cache_dir=str(settings.MODELS_CACHE_DIR))
                AutoModelForSeq2SeqLM.from_pretrained(model_name, cache_dir=str(settings.MODELS_CACHE_DIR))
            elif "roberta" in model_name.lower() or "bert" in model_name.lower():
                from transformers import AutoTokenizer, AutoModelForQuestionAnswering
                AutoTokenizer.from_pretrained(model_name, cache_dir=str(settings.MODELS_CACHE_DIR))
                AutoModelForQuestionAnswering.from_pretrained(model_name, cache_dir=str(settings.MODELS_CACHE_DIR))
            else:
                from sentence_transformers import SentenceTransformer
                SentenceTransformer(model_name, cache_folder=str(settings.MODELS_CACHE_DIR))
            print(f"  ✓ {description} downloaded successfully")
        except Exception as e:
            print(f"  ✗ Failed to download {description}: {e}")
        print()

    # Download NLTK data
    print("Downloading NLTK WordNet data...")
    try:
        import nltk
        nltk.download("wordnet", quiet=True)
        nltk.download("omw-1.4", quiet=True)
        print("  ✓ NLTK data downloaded")
    except Exception as e:
        print(f"  ✗ NLTK download failed: {e}")

    print()
    print("=" * 60)
    print("Model download complete! You can now run: python run.py")
    print("=" * 60)


if __name__ == "__main__":
    download_models()
