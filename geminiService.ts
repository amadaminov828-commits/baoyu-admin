import { GoogleGenAI } from "@google/genai";
import { Transaction, User } from '../types';

// Initialize Gemini Client
// The API key must be obtained exclusively from the environment variable process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateDebtReminder = async (user: User, transactions: Transaction[]): Promise<string> => {
  const userDebt = transactions
    .filter(t => t.userId === user.id && t.remainingAmount > 0)
    .map(t => `${t.productName} (${t.remainingAmount} ${t.currency})`)
    .join(', ');

  const prompt = `
    Quyidagi ma'lumotlar asosida qisqa SMS xabar matnini tayyorla.
    
    Talablar:
    1. Ortiqcha so'zlar (Hurmatli, Assalomu alaykum va h.k) umuman kerak emas.
    2. Faqat: Mijoz ismi, Telefon raqami, va Qarz ma'lumoti bo'lsin.
    3. Format qisqa va lo'nda bo'lsin.

    Ma'lumotlar:
    Mijoz: ${user.name}
    Telefon: ${user.phone}
    Qarzlar: ${userDebt}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Ma'lumot topilmadi.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Xizmat vaqtincha ishlamayapti.";
  }
};

export const analyzeFinancialStatus = async (transactions: Transaction[]): Promise<string> => {
  const dataSummary = JSON.stringify(transactions.map(t => ({
    product: t.productName,
    total: t.totalAmount,
    paid: t.paidAmount,
    currency: t.currency
  })));

  const prompt = `
    Men tikuv mashinalari sotadigan do'kon egasiman. Quyidagi tranzaksiyalar ma'lumotlarini tahlil qil va qisqacha moliyaviy hisobot ber.
    Qaysi valyutada qancha qarz qolganligini hisobla.
    Ma'lumotlar: ${dataSummary}
    Til: O'zbek tili.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Tahlil natijasi bo'sh.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Tahlil qilishda xatolik yuz berdi.";
  }
};