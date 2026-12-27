exports.handler = async (event) => {
    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: { message: "Method Not Allowed" } })
        };
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                error: { message: "GROQ_API_KEY is not configured in Netlify Environment Variables." }
            })
        };
    }

    try {
        const body = JSON.parse(event.body || "{}");
        const payload = {
            model: body.model || "llama-3.3-70b-versatile",
            messages: body.messages || [],
            temperature: body.temperature !== undefined ? body.temperature : 0.3
        };

        if (body.response_format) {
            payload.response_format = body.response_format;
        }

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const data = await response.text();
        return {
            statusCode: response.status,
            headers: { "Content-Type": "application/json" },
            body: data
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: { message: err.message } })
        };
    }
};
