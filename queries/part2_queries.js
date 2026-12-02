db = db.getSiblingDB("spotify");

// Завдання 1. Треки для вечірки
// Знайдіть треки, що підходять для вечірки. Такі треки повинні мати високий danceability (вище 0.7) та високу енергію (також вище 0.7), а тривалість — від 3 до 5 хвилин (180000–300000 мс).
const danceTracks = db["tracks"].find(
  {
    "audio_features.danceability": { $gt: 0.7 },
    "audio_features.energy": { $gte: 0.7 },
    duration_ms: { $gte: 180000, $lte: 300000 }
  },
  {
    "_id": 0,
    track_name: 1,
    artists: 1,
    "audio_features.danceability": 1,
    "audio_features.energy": 1,
    duration_ms: 1
  }
);
console.log(`Знайдені треки для вечірки:`);
console.log(danceTracks);
console.log("===============================");

// Завдання 2. Виконавці, у яких усі треки популярні
// Вважатимемо артиста популярним, якщо у нього є мінімум 3 треки і при цьому мінімальна популярність цих треків становить 60% або вище.
// Знайдіть топ-20 таких артистів і виведіть для кожного ім’я артиста кількість треків, мінімальну та середню популярність з точністю до одного знака після коми.
const tracksAtPopularSingers = db["tracks"].aggregate([
  { $group: {
      _id: "$artists",
      track_count: { $sum: 1 },
      min_popularity: { $min: "$popularity" },
      avg_popularity: { $avg: "$popularity" }
    }
  },
  { $match: {
      track_count: { $gte: 3 },
      min_popularity: { $gte: 60 }
    }
  },
  { $project: {
      _id: 0,
      artist: "$_id",
      track_count: 1,
      avg_popularity: { $round: ["$avg_popularity", 1] },
      min_popularity: 1
    }
  },
  { $unwind: "$artist" },
  { $sort: { track_count: -1, min_popularity: -1, avg_popularity: -1 } },
  { $limit: 20 }
]);
console.log("Top-20 артистів за популярністю:");
console.log(tracksAtPopularSingers);
console.log("===============================");

// Завдання 3. Нетипові треки
// Визначте треки з незвично високим темпом для їхнього жанру за наступним алгоритмом: спочатку розрахуйте середнє значення tempo за допомогою функції $avg та стандартне відхилення за допомогою $stdDevPop по кожному жанру, потім виберіть треки, у яких tempo перевищує середнє плюс два стандартні відхилення (tempo треку > mean жанру + 2 * stdDev жанру).
// У результаті для кожного жанру додайте поля: "avg_tempo" — середній темп, "genre" — назва жанру, "outlier_threshold" — значення порогу для нетипових треків, і "outlier_tracks" — масив об’єктів з інформацією про треки, наприклад:
const mean_tempo_by_genre = db["tracks"].aggregate([
  {
    $group: {
      _id: "$track_genre",
      avg_tempo: { $avg: "$audio_features.tempo" },
      std_dev_tempo: { $stdDevPop: "$audio_features.tempo" },
      tracks: {
        $push: {
          oid: "$track_id",
          track_name: "$track_name",
          popularity: "$popularity",
          artists: "$artists",
          audio_features: {
            tempo: "$audio_features.tempo",
          }
        }
      }
    }
  },
  {
    $project: {
      _id: 0,
      genre: "$_id",
      avg_tempo: { $round: ["$avg_tempo", 2] },
      std_dev_tempo: { $round: ["$std_dev_tempo", 2] },
      outlier_threshold: { $round: [{ $add: ["$avg_tempo", { $multiply: [2, "$std_dev_tempo"] }] }, 2] },
      outlier_tracks: {
        $filter: {
          input: "$tracks",
          as: "track",
          cond: { $gt: ["$$track.audio_features.tempo", { $add: ["$avg_tempo", { $multiply: [2, "$std_dev_tempo"] }] }] }
        },
      }
    }
  },
  {
    $sort: { genre: 1 }
  }
]);
console.log("Середній темп та стандартне відхилення по жанрах:");
console.log(mean_tempo_by_genre)
console.log("===============================");

// Завдання 4: Треки для фонової роботи
// Знайдіть треки, які підходять для фонового прослуховування під час роботи: тихі (loudness < -10), з низькою мовленнєвою складовою (speechiness < 0,1), переважно інструментальні (instrumentalness > 0,5) і не містять explicit-контенту.
const focusTracks = db["tracks"].find({
  explicit: false,
  "audio_features.loudness": { $lt: -10 },
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 }
}, {
  _id: 0,
  track_name: 1,
  artists: 1,
  track_genre: 1,
  popularity: 1,
  "audio_features.loudness": 1,
  "audio_features.speechiness": 1,
  "audio_features.instrumentalness": 1
}).sort({ popularity: -1 })
console.log("Треки для фонової роботи:");
console.log(focusTracks);
console.log("===============================");