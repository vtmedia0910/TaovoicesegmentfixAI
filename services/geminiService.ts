import { GoogleGenAI, Type } from "@google/genai";
import { Segment } from "../types";
import { MIN_SYLLABLES, MAX_SYLLABLES } from "../constants";

// FIX: Per coding guidelines, API key must come from process.env.API_KEY
// and the app should not have UI for managing it.
const getAi = () => {
    if (!process.env.API_KEY) {
        throw new Error("Google AI API Key not found in environment variables.");
    }
    try {
        return new GoogleGenAI({ apiKey: process.env.API_KEY });
    } catch (e) {
        console.error("Failed to initialize GoogleGenAI, possibly due to invalid API key format.", e);
        throw new Error("Failed to initialize GoogleGenAI.");
    }
}

export const getAdvancedSuggestions = async (currentSegment: Segment, prevSegment: Segment | null, nextSegment: Segment | null): Promise<string[]> => {
  try {
    // FIX: getAi() will throw if key is missing. The try/catch will handle it.
    const ai = getAi();

    const prompt = `
      You are an expert Vietnamese voice-over script editor.
      A user needs help refining a voice segment.

      Here is the context:
      - Previous Segment: "${prevSegment ? prevSegment.text : 'Không có'}"
      - **Current Segment (to be improved): "${currentSegment.text}"** (Original syllable count: ${currentSegment.syllable_count})
      - Next Segment: "${nextSegment ? nextSegment.text : 'Không có'}"

      Your task is to provide exactly three distinct suggestions to improve the "Current Segment".

      CRITICAL CONSTRAINTS FOR ALL SUGGESTIONS:
      1. The suggested text MUST have a syllable count STRICTLY between ${MIN_SYLLABLES} and ${MAX_SYLLABLES} syllables.
      2. The core meaning must be preserved or logically enhanced based on context.
      3. The output MUST be a valid JSON array of strings, containing exactly three strings in the specified order. Do not add any extra text or explanations outside the JSON array.

      Provide the following three types of suggestions in this exact order:

      1.  **Padding/Filler Suggestion:** Rewrite the segment by adding filler words ("từ đệm") to adjust the length and improve natural flow. **Crucially, the original words and phrasing must be kept as intact as possible.** Only add words where necessary to meet syllable count requirements.
      2.  **Contextual Rewrite Suggestion:** Rewrite the segment to create a smoother, more logical transition from the "Previous Segment" and into the "Next Segment". You have more creative freedom here to rephrase completely if it improves the overall narrative flow.
      3.  **General Optimization Suggestion:** Provide a general-purpose improved version of the segment. Focus on making it more concise, clear, and impactful, while respecting the syllable count rules.

      Example output for a different input:
      [
        "Đây là gợi ý thứ nhất có thêm các từ đệm.",
        "Đây là gợi ý thứ hai được viết lại theo ngữ cảnh của câu chuyện.",
        "Đây là gợi ý thứ ba được tối ưu hóa chung cho hay hơn."
      ]

      Now, provide the three suggestions for the current segment.
    `;
    
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
            }
        }
    });

    const jsonText = response.text.trim();
    const suggestions = JSON.parse(jsonText);
    return Array.isArray(suggestions) && suggestions.length > 0 ? suggestions : ["AI không thể đưa ra gợi ý, vui lòng thử lại."];
  } catch (error) {
    console.error("Error getting AI suggestions:", error);
    // FIX: Generic error message, removed API key specific alert.
    alert("Đã xảy ra lỗi khi lấy gợi ý từ AI. Vui lòng thử lại.");
    return ["Đã xảy ra lỗi khi lấy gợi ý."];
  }
};


export const bulkFixSegments = async (segments: Segment[]): Promise<Segment[]> => {
    try {
        const ai = getAi();

        const prompt = `
        You are an expert Vietnamese voice-over script editor. You will be given a JSON array of text segments.
        Your task is to fix all of them according to these rules:
        1.  **Syllable Count:** Adjust the wording of each segment so that its syllable count is STRICTLY between 15 and 22 syllables. This is the highest priority.
        2.  **Improve Flow:** Ensure a smooth, natural transition between the segments.
        3.  **Fix Grammar:** Correct any grammatical errors or typos.
        4.  **Preserve Meaning:** Maintain the original core meaning of the text.

        The input is a JSON array of objects, each with a 'segment_id' and 'text'.
        The output MUST be a valid JSON array with the exact same structure and 'segment_id's, containing the modified text.

        Input Segments:
        ${JSON.stringify(segments.map(s => ({segment_id: s.segment_id, text: s.text})), null, 2)}
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-pro", // Using Pro for more complex reasoning task
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                 responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            segment_id: { type: Type.STRING },
                            text: { type: Type.STRING }
                        }
                    }
                }
            }
        });

        const jsonText = response.text.trim();
        const fixedSegmentsData = JSON.parse(jsonText) as {segment_id: string; text: string}[];

        // Merge results back into original segments
        const updatedSegments = segments.map(originalSegment => {
            const fixedData = fixedSegmentsData.find(fs => fs.segment_id === originalSegment.segment_id);
            if (fixedData) {
                return {
                    ...originalSegment,
                    text: fixedData.text,
                };
            }
            return originalSegment;
        });

        return updatedSegments;

    } catch (error) {
        console.error("Error during bulk AI fix:", error);
        // FIX: Generic error message, removed API key specific alert.
        alert("Đã xảy ra lỗi trong quá trình sửa hàng loạt. Vui lòng thử lại.");
        return segments; // Return original segments on error
    }
};

export const mergeSegmentsWithAI = async (segment1: Segment, segment2: Segment): Promise<string> => {
    try {
        const ai = getAi();
        const prompt = `
        You are an expert Vietnamese copywriter. Your task is to merge two separate text segments into one single, coherent, and natural-sounding sentence.

        Segment 1: "${segment1.text}"
        Segment 2: "${segment2.text}"

        CRITICAL CONSTRAINTS:
        1. The merged text MUST have a syllable count STRICTLY between ${MIN_SYLLABLES} and ${MAX_SYLLABLES} syllables.
        2. Preserve the core meaning of both original segments.
        3. The output must be a single string containing only the merged text. Do not add explanations or any other text.

        Now, merge the two segments.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const mergedText = response.text.trim();
        return mergedText || `${segment1.text} ${segment2.text}`; // Fallback if AI returns empty
    } catch (error) {
        console.error("Error merging segments with AI:", error);
        // FIX: Generic error message, removed API key specific alert.
        alert("Đã xảy ra lỗi khi ghép nối bằng AI. Văn bản sẽ được ghép nối thủ công.");
        return `${segment1.text} ${segment2.text}`; // Fallback on error
    }
};

export type SuggestionType = 'padding' | 'contextual' | 'optimization';

export const getTargetedSuggestion = async (
    currentSegment: Segment,
    prevSegment: Segment | null,
    nextSegment: Segment | null,
    suggestionType: SuggestionType
): Promise<string> => {
    try {
        const ai = getAi();
        let suggestionDescription = '';
        switch (suggestionType) {
            case 'padding':
                suggestionDescription = 'Rewrite the segment by adding filler words ("từ đệm") to adjust the length and improve natural flow. Crucially, the original words and phrasing must be kept as intact as possible. Only add words where necessary to meet syllable count requirements.';
                break;
            case 'contextual':
                suggestionDescription = 'Rewrite the segment to create a smoother, more logical transition from the "Previous Segment" and into the "Next Segment". You have more creative freedom here to rephrase completely if it improves the overall narrative flow.';
                break;
            case 'optimization':
                suggestionDescription = 'Provide a general-purpose improved version of the segment. Focus on making it more concise, clear, and impactful, while respecting the syllable count rules.';
                break;
        }

        const prompt = `
        You are an expert Vietnamese voice-over script editor.
        A user needs help refining a voice segment.

        Here is the context:
        - Previous Segment: "${prevSegment ? prevSegment.text : 'Không có'}"
        - **Current Segment (to be improved): "${currentSegment.text}"**
        - Next Segment: "${nextSegment ? nextSegment.text : 'Không có'}"

        Your task is to provide ONE SINGLE suggestion based on the following instruction:
        **Instruction: ${suggestionDescription}**

        CRITICAL CONSTRAINTS:
        1. The suggested text MUST have a syllable count STRICTLY between ${MIN_SYLLABLES} and ${MAX_SYLLABLES} syllables.
        2. The core meaning must be preserved or logically enhanced based on context.
        3. The output MUST be a single string containing only the suggested text. Do not add any extra text, explanations, or JSON formatting.

        Now, provide the single suggestion.
    `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text.trim();
    } catch (error) {
        console.error(`Error getting targeted suggestion for segment ${currentSegment.segment_id}:`, error);
        // Return original text as a fallback for this specific segment
        return currentSegment.text; 
    }
};
