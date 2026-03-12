import { GoogleGenAI } from "@google/genai";

const getApiKey = () => {
  // @ts-ignore
  return process.env.API_KEY || process.env.GEMINI_API_KEY;
};

export const generateCarImages = async (
  details: { year: string; make: string; model: string; color: string },
  angles: string[],
  environment: string,
  size: "1K" | "2K" | "4K",
  referenceImages: { data: string; mimeType: string }[]
) => {
  const ai = new GoogleGenAI({ apiKey: getApiKey() });
  
  const carParts = [details.year, details.make, details.model].filter(Boolean).join(' ');
  const carDesc = carParts ? `${carParts}${details.color ? ` (${details.color})` : ''}` : 'car';
  
  const anglesToUse = angles.length > 0 ? angles : ['Standard'];

  const promises = anglesToUse.map(async (angle) => {
    const prompt = `A professional, photorealistic automotive marketing image of a ${carDesc}. Camera angle: ${angle}. Environment: ${environment || 'Studio Lighting'}. High quality, cinematic lighting. Generate only the image.`;

    const parts: any[] = referenceImages.map(img => ({
      inlineData: {
        data: img.data.split(',')[1],
        mimeType: img.mimeType
      }
    }));
    parts.push({ text: prompt });

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [
        {
          role: 'user',
          parts
        }
      ],
      config: {
        responseModalities: ['IMAGE'],
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: size,
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }

    throw new Error(`No image generated for angle: ${angle}`);
  });

  return Promise.all(promises);
};

export const editCarImage = async (
  base64Image: string,
  mimeType: string,
  editPrompt: string
) => {
  const ai = new GoogleGenAI({ apiKey: getApiKey() });
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: base64Image.split(',')[1],
              mimeType: mimeType,
            },
          },
          {
            text: `Edit this image: ${editPrompt}. Maintain the same car and environment, only apply the requested change. Generate only the image.`,
          },
        ],
      }
    ],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: "1K"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  throw new Error("No image generated");
};

export const generateCarVideo = async (
  base64Image: string,
  mimeType: string,
  prompt?: string
) => {
  const ai = new GoogleGenAI({ apiKey: getApiKey() });
  
  let operation = await ai.models.generateVideos({
    model: 'veo-2.0-generate-001',
    prompt: prompt || 'A smooth, cinematic tracking shot of the car in motion. High quality, photorealistic, 8k.',
    image: {
      imageBytes: base64Image.split(',')[1],
      mimeType: mimeType,
    },
    config: {
      numberOfVideos: 1,
      aspectRatio: '16:9'
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({operation: operation});
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!downloadLink) throw new Error("Video generation failed");

  const response = await fetch(downloadLink, {
    method: 'GET',
    headers: {
      'x-goog-api-key': getApiKey(),
    },
  });
  
  if (!response.ok) {
    throw new Error("Failed to fetch video file");
  }
  
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};
