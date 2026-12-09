import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const API_URL = `${API_BASE_URL.replace(/\/$/, "")}/api/vocabulary`;

export const fetchStats = async () => {
  const { data } = await axios.get(`${API_URL}/stats`);
  return data;
};

export const fetchVocabList = async (params = {}) => {
  const { data } = await axios.get(API_URL, { params });
  return data;
};

export const fetchSingleVocab = async (id) => {
  const { data } = await axios.get(`${API_URL}/${id}`);
  return data;
};

export const addVocabToDB = async (vocabData) => {
  const { data } = await axios.post(API_URL, vocabData);
  return data;
};

export const updateVocabInDB = async (id, updateData) => {
  const { data } = await axios.put(`${API_URL}/${id}`, updateData);
  return data;
};

export const deleteVocabFromDB = async (id) => {
  const { data } = await axios.delete(`${API_URL}/${id}`);
  return data;
};

//English -> Bangla & Dictionary Auto Lookup
export const lookupEnglishWord = async (word) => {
  const cleanWord = word.trim().toLowerCase();
  let result = {
    englishWord: cleanWord,
    englishDefinition: "",
    banglaMeaning: "",
    ipaPronunciation: "",
    partOfSpeech: "noun",
    exampleSentence: "",
  };

  // Free Dictionary API
  try {
    const dictRes = await axios.get(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${cleanWord}`,
    );
    const entry = dictRes.data[0];

    // IPA Pronunciation
    const phoneticObj = entry.phonetics?.find((p) => p.text);
    result.ipaPronunciation = entry.phonetic || phoneticObj?.text || "";

    // Meaning, Part of Speech ও Example
    if (entry.meanings && entry.meanings.length > 0) {
      const firstMeaning = entry.meanings[0];
      result.partOfSpeech = firstMeaning.partOfSpeech || "noun";
      if (firstMeaning.definitions && firstMeaning.definitions.length > 0) {
        result.englishDefinition = firstMeaning.definitions[0].definition || "";
        result.exampleSentence = firstMeaning.definitions[0].example || "";
      }
    }
  } catch (err) {
    console.warn(
      "Dictionary API lookup failed, falling back to manual/translation.",
    );
  }

  // English -> Bangla Translation (MyMemory Free API)
  try {
    const transRes = await axios.get(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=en|bn`,
    );
    if (transRes.data?.responseData?.translatedText) {
      result.banglaMeaning = transRes.data.responseData.translatedText;
    }
  } catch (err) {
    console.warn("Translation API failed.");
  }

  return result;
};

// ৩. Bangla -> English Auto Lookup
export const lookupBanglaWord = async (banglaText) => {
  const cleanText = banglaText.trim();
  const transRes = await axios.get(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanText)}&langpair=bn|en`,
  );

  const mainTranslation = transRes.data?.responseData?.translatedText || "";
  const matches =
    transRes.data?.matches
      ?.map((m) => m.translation)
      .filter((val, idx, arr) => val && arr.indexOf(val) === idx)
      .slice(0, 5) || [];

  return {
    mainTranslation,
    matches,
  };
};
