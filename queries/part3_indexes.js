db = db.getSiblingDB("spotify");

db["tracks"].dropIndexes();

const explainBefore = db.tracks.find({
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
}).sort({ popularity: -1 })
  .explain("executionStats");

print("Explain before creating index:")
print("executionTimeMillis:")
printjson(explainBefore.executionStats.executionTimeMillis)
print("totalDocsExamined:")
printjson(explainBefore.executionStats.totalDocsExamined)
print("totalKeysExamined:")
printjson(explainBefore.executionStats.totalKeysExamined)
print("executionStages:")
printjson(explainBefore.executionStats.executionStages.inputStage.stage)

db["tracks"].createIndex({ track_genre: -1, popularity: -1, "audio_features.danceability": -1 });

const explainAfter = db.tracks.find({
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
}).sort({ popularity: -1 })
  .explain("executionStats");

print("Explain after creating index:")
print("executionTimeMillis:")
printjson(explainAfter.executionStats.executionTimeMillis)
print("totalDocsExamined:")
printjson(explainAfter.executionStats.totalDocsExamined)
print("totalKeysExamined:")
printjson(explainAfter.executionStats.totalKeysExamined)
print("executionStages:")
printjson(explainAfter.executionStats.executionStages.stage)