const { categories, clean, reportFields, reportError } = require("../services/reportFields");
const { searchMatches } = require("../services/matching");

const properties = Object.fromEntries(
    ["title", "location", "occurredAt", "description", "brand", "color", "query"].map(key => [key, { type: "string" }])
);
properties.type = { type: "string", enum: ["", "lost", "found"] };
properties.category = { type: "string", enum: ["", ...categories] };
const schema = { type: "object", properties, required: Object.keys(properties), additionalProperties: false };

function instructions() {
    return [
        "Extract details for a university lost and found report in short bilingual English or Urdu conversations.",
        "Use empty strings for unknown fields. Retain the existing draft unless the user corrects it.",
        "Lost means the user lost their own item; found means they picked up someone else's item.",
        "Use a short item title, location, category and keywords for a MongoDB text search.",
        "Only include a date if supplied or reasonably resolved from a relative date. Output the ISO date with timezone.",
        "Exclude credentials and personal contact details. Never claim a match exists or tell the user an item was posted.",
        `Current time in Lahore: ${new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "long",
        }).format(new Date())}. Lahore is UTC+05:00.`,
    ].join(" ");
}

async function extractWithGrok(message, draft, question) {
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return null;
    const response = await fetch("https://api.x.ai/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({
            model: process.env.XAI_MODEL || "grok-4.7",
            store: false,
            reasoning: { effort: "low" },
            max_output_tokens: 1200,
            input: [
                { role: "system", content: instructions() },
                { role: "user", content: JSON.stringify({ draft, question, message }) },
            ],
            text: { format: { type: "json_schema", name: "refound_intake", schema, strict: true } },
        }),
    });
    if (!response.ok) throw new Error(`Grok returned HTTP ${response.status}`);
    const data = await response.json();
    const output = data.output?.flatMap(entry => entry.content || [])
        .find(entry => entry.type === "output_text")?.text;
    return JSON.parse(output);
}

const questions = {
    type: ["Did you lose it or find it?", ["Lost", "Found"]],
    title: ["What was the item? A colour or brand can help narrow it down.", []],
    category: ["Which of these categories fits your item?", categories],
    location: ["Where on campus did this happen?", ["Central Library", "Academic Block", "Cafeteria"]],
    occurredAt: ["When did that happen? You can choose a time below or enter an ISO date and time.", ["Just now", "Yesterday"]],
};

function parseWhen(message) {
    const answer = message.trim().toLowerCase();
    if (["just now", "today", "now"].includes(answer)) return new Date().toISOString();
    if (answer === "yesterday") return new Date(Date.now() - 86400000).toISOString();
    if (!/^\d{4}-\d\d-\d\dt/.test(answer)) return "";
    const when = new Date(message);
    return Number.isFinite(when.getTime()) && when <= new Date() ? when.toISOString() : "";
}

function applyAnswer(draft, message, field) {
    if (field === "type" && /^(lost|found)$/i.test(message)) draft.type = message.toLowerCase();
    if (field === "title") draft.title ||= message.replace(/^(?:it was|it is) (?:a |an |the )?/i, "").slice(0, 100);
    if (field === "category") draft.category ||= categories.find(category => category.toLowerCase() === message.toLowerCase()) || "";
    if (field === "location") draft.location ||= message.replace(/^(?:it was |i found it |i lost it )?(?:at|in|near) /i, "").slice(0, 150);
    if (field === "occurredAt") draft.occurredAt ||= parseWhen(message);
}

function applyReportStatement(draft, message) {
    const statement = message.match(/^(?:i\s+)?(?:(?:want|need) to report\s+)?(lost|misplaced|found|picked up)\b\s*(.*)/i);
    if (!statement) return;
    const [, verb, details] = statement;
    draft.type ||= /^(lost|misplaced)$/i.test(verb) ? "lost" : "found";
    const time = details.match(/\b(just now|yesterday|today)\b[.!]?$/i);
    const rest = time ? details.slice(0, time.index).trim() : details;
    const [item, place] = rest.split(/\s+(?:at|near|in)\s+(.+)/i);
    const title = item.replace(/^(?:my|a|an|the)\s+/i, "").replace(/[.!]$/, "").trim();
    if (!/^(?:item|something)?$/i.test(title)) draft.title ||= title.slice(0, 100);
    if (place && !/^\d/.test(place)) draft.location ||= place.replace(/[.!]$/, "").slice(0, 150);
    if (time) draft.occurredAt ||= parseWhen(time[1]);
}

function conversationHelp(message) {
    const text = message.toLowerCase().replace(/[.!?]+$/, "").trim();
    if (/^(?:hi|hey|hello|salam|assalam(?:u)? alaikum)(?: there)?$/.test(text)) {
        return { reply: "Hi! Tell me what you lost or found, or ask me to look for an item." };
    }
    if (/^(?:thanks|thank you|shukriya)(?: so much| for .*| a lot)?$/.test(text)) {
        return { reply: "You're welcome. I'm here if you need anything else with your item." };
    }
    if (/\bclaim\b/.test(text) && /^(?:how|where|can|help|i want|i need|claim)/.test(text)) {
        return {
            reply: "Open a found report that looks like yours and choose Claim this item. Describe a detail only you would know. An administrator will review it and send you an update if they approve it.",
            action: "claim",
        };
    }
    if (/^(?:check (?:my )?(?:matches|notifications)|(?:show|open) (?:my )?notifications|(?:do i have|any) (?:new )?matches)$/.test(text)) {
        return { reply: "Your inbox shows possible matches and updates on your claims.", action: "inbox" };
    }
    if (/^(?:(?:how|what) (?:are|can|do) you|(?:help|what can you do)$|how (?:do|can) i report)/.test(text)) {
        return { reply: "I can look through campus reports, help you write a lost or found report, or explain how to claim an item. What would you like to do?" };
    }
    return null;
}

function nextField(draft) {
    if (!["lost", "found"].includes(draft.type)) return "type";
    if (draft.title.length < 3 || draft.title.length > 100) return "title";
    if (!categories.includes(draft.category)) return "category";
    if (draft.location.length < 2 || draft.location.length > 150) return "location";
    if (!draft.occurredAt || !Number.isFinite(Date.parse(draft.occurredAt)) || new Date(draft.occurredAt) > new Date()) return "occurredAt";
    return null;
}

function removeContactDetails(value) {
    return value.replace(/\S+@\S+|(?:\+92|0)3(?:[ -]?\d){9}/g, "[contact removed]");
}

async function assistant(req, res, next) {
    try {
        const { message: input, draft: previous, question } = req.body || {};
        const raw = clean(input);
        if (!raw || raw.length > 600) return res.status(400).json({ message: "Enter a message of up to 600 characters." });
        const message = removeContactDetails(raw);
        const draft = reportFields(previous || {});
        for (const key of Object.keys(draft)) draft[key] = removeContactDetails(draft[key]).slice(0, 600);
        const field = Object.hasOwn(questions, question) ? question : null;
        const help = conversationHelp(message);
        if (help) {
            return res.json({
                ...help, draft, matches: [], choices: field ? questions[field][1] : [],
                question: field, ready: !reportError(draft), mode: "local",
            });
        }
        const search = message.match(/^(?:can you |could you |please )?(?:find|search for|look for|looking for|i(?:'m| am) looking for)\s+(.+?)[.!?]*$/is);
        if (search) {
            const matches = await findMatches({ type: "lost" }, search[1]);
            return res.json({
                draft, matches, choices: field ? questions[field][1] : [], question: field,
                ready: !reportError(draft), mode: "local",
                reply: matches.length
                    ? "I found some reports that might match. Open one to check the details."
                    : "I couldn't find a matching found report. Try a shorter description, such as the item name or brand.",
            });
        }

        let extracted = null;
        let mode = "local";
        try {
            if (field !== "type" || !/^(lost|found)$/i.test(message)) {
                extracted = await extractWithGrok(message, draft, field);
            }
            if (extracted) mode = "grok";
        } catch (error) {
            mode = "unavailable";
            console.warn("Grok intake:", error.message);
        }
        for (const [key, value] of Object.entries(reportFields(extracted || {}))) {
            if (value) draft[key] = value;
        }
        if (!field || field === "type" || field === "title") applyReportStatement(draft, message);
        applyAnswer(draft, message, field);
        if (!field) {
            if (!draft.type && /[?]$/.test(message)) {
                return res.json({
                    draft, matches: [], choices: [], question: null, ready: false, mode,
                    reply: "I can help with campus lost and found. Try telling me what happened or ask me to find an item.",
                });
            }
            if (!draft.type) draft.title ||= message.slice(0, 100);
        }
        const matches = await findMatches(draft, clean(extracted?.query) || draft.title);
        const missing = nextField(draft);
        const [prompt, choices] = missing
            ? questions[missing]
            : ["I have the details. Take a quick look at the draft before you publish it.", []];
        const reply = field || !draft.type ? prompt : `I can help you with that. ${prompt}`;
        res.json({ draft, matches, reply, choices, question: missing, ready: !reportError(draft), mode });
    } catch (error) { next(error); }
}

async function findMatches(draft, query) {
    return (await searchMatches(draft, query)).map(({ _id, title, location, type }) => ({ _id, title, location, type }));
}

module.exports = { assistant };
