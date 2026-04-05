// Offline assistant brain - processes text commands and returns responses
// No external API calls - all processing done locally

export interface AssistantResponse {
  text: string;
  type: "info" | "answer" | "error" | "greeting";
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString([], {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function tryMath(input: string): string | null {
  // Extract a math expression from the input
  const cleaned = input
    .toLowerCase()
    .replace(/what is|calculate|compute|solve|equals?|result of/gi, "")
    .replace(/plus/g, "+")
    .replace(/minus/g, "-")
    .replace(/times|multiplied by/g, "*")
    .replace(/divided by/g, "/")
    .replace(/to the power of|raised to/g, "**")
    .replace(/percent of/g, "* 0.01 *")
    .replace(/square root of/g, "Math.sqrt(")
    .trim();

  // Simple safe math evaluation - only allow numbers and operators
  const mathExpr = cleaned.match(/^[\d\s+\-*/().%^Msqrt]+$/);
  if (!mathExpr) return null;

  try {
    // Only evaluate if it looks like a math expression
    if (!/\d/.test(cleaned)) return null;

    let expr = cleaned;
    // Handle square root
    if (expr.includes("Math.sqrt(")) {
      expr = expr + ")";
    }

    // Use Function constructor for safe eval
    const result = new Function(`"use strict"; return (${expr})`)();
    if (typeof result === "number" && isFinite(result)) {
      const formatted = Number.isInteger(result) ? result.toString() : result.toFixed(6).replace(/\.?0+$/, "");
      return `The result is ${formatted}`;
    }
  } catch {
    // Not a valid math expression
  }
  return null;
}

function getUnitConversion(input: string): string | null {
  const lower = input.toLowerCase();

  // Temperature conversions
  const celsiusToF = lower.match(/(\d+(?:\.\d+)?)\s*(?:degrees?\s*)?(?:celsius|centigrade|°c)\s*(?:to|in)\s*fahrenheit/);
  if (celsiusToF) {
    const c = parseFloat(celsiusToF[1]);
    const f = (c * 9) / 5 + 32;
    return `${c}°C is ${f.toFixed(1)}°F`;
  }

  const fahrenheitToC = lower.match(/(\d+(?:\.\d+)?)\s*(?:degrees?\s*)?(?:fahrenheit|°f)\s*(?:to|in)\s*celsius/);
  if (fahrenheitToC) {
    const f = parseFloat(fahrenheitToC[1]);
    const c = ((f - 32) * 5) / 9;
    return `${f}°F is ${c.toFixed(1)}°C`;
  }

  // Distance conversions
  const kmToMi = lower.match(/(\d+(?:\.\d+)?)\s*(?:km|kilometers?|kilometres?)\s*(?:to|in)\s*miles?/);
  if (kmToMi) {
    const km = parseFloat(kmToMi[1]);
    const mi = km * 0.621371;
    return `${km} km is ${mi.toFixed(2)} miles`;
  }

  const miToKm = lower.match(/(\d+(?:\.\d+)?)\s*miles?\s*(?:to|in)\s*(?:km|kilometers?|kilometres?)/);
  if (miToKm) {
    const mi = parseFloat(miToKm[1]);
    const km = mi * 1.60934;
    return `${mi} miles is ${km.toFixed(2)} km`;
  }

  // Weight conversions
  const kgToLb = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilograms?)\s*(?:to|in)\s*(?:lb|lbs|pounds?)/);
  if (kgToLb) {
    const kg = parseFloat(kgToLb[1]);
    const lb = kg * 2.20462;
    return `${kg} kg is ${lb.toFixed(2)} pounds`;
  }

  const lbToKg = lower.match(/(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\s*(?:to|in)\s*(?:kg|kilograms?)/);
  if (lbToKg) {
    const lb = parseFloat(lbToKg[1]);
    const kg = lb / 2.20462;
    return `${lb} pounds is ${kg.toFixed(2)} kg`;
  }

  return null;
}

const GREETINGS = ["hello", "hi", "hey", "good morning", "good afternoon", "good evening", "howdy", "greetings", "what's up", "sup"];
const FAREWELLS = ["bye", "goodbye", "see you", "later", "farewell", "good night", "take care", "ciao"];

export function processCommand(input: string): AssistantResponse {
  const lower = input.toLowerCase().trim();
  const now = new Date();

  // Greetings
  if (GREETINGS.some((g) => lower.includes(g))) {
    const hour = now.getHours();
    let greeting = "Hello";
    if (hour < 12) greeting = "Good morning";
    else if (hour < 17) greeting = "Good afternoon";
    else greeting = "Good evening";
    return { text: `${greeting}! I'm your offline voice assistant. How can I help you?`, type: "greeting" };
  }

  // Farewells
  if (FAREWELLS.some((f) => lower.includes(f))) {
    return { text: "Goodbye! Have a great day!", type: "greeting" };
  }

  // Time
  if (lower.includes("what time") || lower.includes("current time") || lower === "time") {
    return { text: `The current time is ${formatTime(now)}`, type: "info" };
  }

  // Date
  if (lower.includes("what day") || lower.includes("what date") || lower.includes("today's date") || lower === "date" || lower === "today") {
    return { text: `Today is ${formatDate(now)}`, type: "info" };
  }

  // Day of week
  if (lower.includes("day of the week") || lower.includes("what day is it")) {
    return { text: `Today is ${now.toLocaleDateString([], { weekday: "long" })}`, type: "info" };
  }

  // Unit conversions
  const conversion = getUnitConversion(lower);
  if (conversion) {
    return { text: conversion, type: "answer" };
  }

  // Math
  const mathResult = tryMath(lower);
  if (mathResult) {
    return { text: mathResult, type: "answer" };
  }

  // Timer/alarm info (can't actually set system timer from browser)
  if (lower.includes("timer") || lower.includes("alarm") || lower.includes("remind")) {
    return {
      text: "I can keep track of time for you. The current time is " + formatTime(now) + ". Note: I cannot set system alarms as I run in the browser.",
      type: "info",
    };
  }

  // Battery / system info - not accessible from browser
  if (lower.includes("battery")) {
    return { text: "I cannot access battery information from the browser environment.", type: "info" };
  }

  // Jokes
  if (lower.includes("joke") || lower.includes("funny") || lower.includes("make me laugh")) {
    const jokes = [
      "Why do programmers prefer dark mode? Because light attracts bugs!",
      "Why did the computer go to the doctor? Because it had a virus!",
      "I told my computer I needed a break. Now it won't stop sending me Kit Kat ads.",
      "Why was the math book sad? Because it had too many problems.",
      "How many programmers does it take to change a lightbulb? None — that's a hardware problem.",
      "What do you call a computer that sings? A Dell.",
      "Why did the developer go broke? Because he used up all his cache.",
    ];
    const joke = jokes[Math.floor(Math.random() * jokes.length)];
    return { text: joke, type: "answer" };
  }

  // Facts
  if (lower.includes("fun fact") || lower.includes("tell me a fact") || lower.includes("interesting fact")) {
    const facts = [
      "The first computer bug was an actual bug — a moth found in a Harvard Mark II computer in 1947.",
      "The average person spends about 6 months of their lifetime waiting for red lights.",
      "Honey never spoils — archaeologists have found 3000-year-old honey in Egyptian tombs that was still edible.",
      "A group of flamingos is called a flamboyance.",
      "Octopuses have three hearts and blue blood.",
      "The Eiffel Tower grows about 6 inches in summer due to thermal expansion.",
      "There are more possible iterations of a game of chess than there are atoms in the known universe.",
    ];
    const fact = facts[Math.floor(Math.random() * facts.length)];
    return { text: fact, type: "answer" };
  }

  // Who are you / capabilities
  if (lower.includes("who are you") || lower.includes("what are you") || lower.includes("what can you do") || lower.includes("your name") || lower.includes("capabilities") || lower.includes("help")) {
    return {
      text:
        "I'm an offline voice assistant running entirely in your browser. I can tell you the time and date, do math calculations, convert units (temperature, distance, weight), tell jokes, share fun facts, and have a basic conversation. Everything works without an internet connection!",
      type: "info",
    };
  }

  // How are you
  if (lower.includes("how are you") || lower.includes("how do you feel") || lower.includes("are you okay")) {
    return { text: "I'm doing great, thanks for asking! Ready to help you with anything I can.", type: "greeting" };
  }

  // Thanks
  if (lower.includes("thank") || lower.includes("thanks") || lower.includes("appreciate")) {
    return { text: "You're welcome! Let me know if there's anything else I can help with.", type: "greeting" };
  }

  // Weather (can't access without internet)
  if (lower.includes("weather") || lower.includes("temperature outside") || lower.includes("forecast")) {
    return {
      text: "I'm running fully offline, so I can't fetch live weather data. You might want to check a weather app or website for that.",
      type: "info",
    };
  }

  // Day calculation
  const daysMatch = lower.match(/how many days (?:until|till|before|to) (.+)/);
  if (daysMatch) {
    const targetDate = new Date(daysMatch[1]);
    if (!isNaN(targetDate.getTime())) {
      const diffTime = targetDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays > 0) return { text: `There are ${diffDays} days until ${daysMatch[1]}.`, type: "answer" };
      if (diffDays < 0) return { text: `That was ${Math.abs(diffDays)} days ago.`, type: "answer" };
      return { text: "That's today!", type: "answer" };
    }
  }

  // Default fallback
  return {
    text: `I heard you say: "${input}". I'm an offline assistant with limited capabilities. I can tell time, do math, convert units, tell jokes, and share facts. Try asking me something like "what time is it" or "what is 25 times 4".`,
    type: "answer",
  };
}
