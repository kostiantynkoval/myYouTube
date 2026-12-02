import os
from pathlib import Path
import pandas as pd
from pymongo import MongoClient
from tqdm import tqdm
from dotenv import load_dotenv
from kaggle.api.kaggle_api_extended import KaggleApi

load_dotenv()

MONGO_URI = os.environ["MONGO_URI"]
KAGGLE_USERNAME = os.getenv("KAGGLE_USERNAME")
KAGGLE_API_TOKEN = os.getenv("KAGGLE_API_TOKEN")
DB_NAME = "spotify"
COLLECTION_NAME = "tracks_raw"
DATASET_SLUG = "maharshipandya/-spotify-tracks-dataset"
DOWNLOAD_PATH = Path("./data")
TARGET_FILE = DOWNLOAD_PATH / "dataset.csv"   # шлях до завантаженого файлу з Kaggle
BATCH_SIZE = 1000

def is_collection_populated(collection, min_docs: int = 4000) -> bool:
    print(f"Перевіряємо, чи колекція '{collection.name}' вже заповнена... {collection.count_documents({}, limit=min_docs)} документів знайдено.")
    return collection.count_documents({}, limit=min_docs) >= min_docs

def init_mongodb():
    if not MONGO_URI:
        raise ValueError("Не знайдено MONGO_URI у .env файлі!")

    # Підключаємось до MongoDB Atlas через контекстний менеджер
    with MongoClient(MONGO_URI) as client:
        db = client[DB_NAME]
        if is_collection_populated(db[COLLECTION_NAME]):
            print(f"Колекція '{COLLECTION_NAME}' вже заповнена. Пропускаємо завантаження.")
            return



        if TARGET_FILE.exists() and TARGET_FILE.stat().st_size > 0:
            print(f"Датасет вже є: {TARGET_FILE.resolve()}. Пропускаємо завантаження.")
        else:
            # Перевіряємо, чи змінні справді підтягнулися (захист від помилок із шляхом до .env)
            if not KAGGLE_USERNAME or not KAGGLE_API_TOKEN:
                raise ValueError("Не знайдено KAGGLE_USERNAME або KAGGLE_API_TOKEN. Перевір наявність файлу .env!")
            print("Датасет не знайдено. Починаємо завантаження...")
            DOWNLOAD_PATH.mkdir(parents=True, exist_ok=True)
            os.makedirs(DOWNLOAD_PATH, exist_ok=True)
            api = KaggleApi()
            api.authenticate()
            api.dataset_download_files(
                dataset=DATASET_SLUG,
                path=str(DOWNLOAD_PATH),
                unzip=True
            )
            print("Завантаження завершено!")

        # Видаляємо колекцію якщо існує — для ідемпотентного повторного запуску
        db[COLLECTION_NAME].drop()

        df = pd.read_csv(TARGET_FILE, low_memory=False)
        print(f"Завантажуємо{len(df)} треків...")

        # Приводимо типи
        df["explicit"] = df["explicit"].astype(bool)


        # Цілі числа
        int_cols = ["popularity", "duration_ms", "key", "mode", "time_signature"]
        for col in int_cols:
          df[col] = df[col].astype(int)


        # Числа з плаваючою точкою
        float_cols = [
          "danceability", "energy", "loudness", "speechiness",
          "acousticness", "instrumentalness", "liveness",
          "valence", "tempo"
        ]
        for col in float_cols:
          df[col] = df[col].astype(float)


        # Прибираємо записи, в яких немає виконавця або назви треку
        query = df["artists"].isna() | df["track_name"].isna()
        records = df[~query].to_dict("records")


        # Завантажуємо батчами — вставка 114k документів однією операцією може впасти по пам'яті
        for i in tqdm(range(0, len(records), BATCH_SIZE)):
          db["tracks_raw"].insert_many(records[i : i + BATCH_SIZE])


        print(f"Завантажено документів:{db['tracks_raw'].count_documents({})}")
        print(f"Приклад документа:")
        print(db["tracks_raw"].find_one())


if __name__ == "__main__":
    init_mongodb()
