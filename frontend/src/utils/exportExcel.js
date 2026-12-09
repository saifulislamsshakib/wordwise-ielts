import * as XLSX from "xlsx";

export const exportVocabularyToExcel = (words) => {
  if (!words || words.length === 0) {
    alert("No vocabulary words available to export!");
    return;
  }

  // Excel শিটের কলাম সাজানো
  const formattedData = words.map((word, index) => ({
    SL: index + 1,
    "English Word": word.englishWord,
    "Part of Speech": word.partOfSpeech,
    "Bangla Meaning": word.banglaMeaning,
    "Bangla Pronunciation": word.banglaPronunciation || "-",
    IPA: word.ipaPronunciation || "-",
    "English Definition": word.englishDefinition || "-",
    "Example Sentence": word.exampleSentence || "-",
    "Bangla Example": word.banglaExample || "-",
    Category: word.category,
    "Learning Status": word.learningStatus,
    "Personal Note": word.personalNote || "-",
    "Added Date": new Date(word.createdAt).toLocaleDateString(),
  }));

  const worksheet = XLSX.utils.json_to_sheet(formattedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "WordWise IELTS");

  // ফাইল ডাউনলোড
  const fileName = `WordWise_IELTS_Vocabulary_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(workbook, fileName);
};
