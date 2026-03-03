import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { GoogleGenerativeAI } from '@google/generative-ai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// API Key loaded from exact env var now for Vercel
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    console.warn("⚠️ Warning: GEMINI_API_KEY environment variable is not set.");
}

// Scrape content from a URL
async function scrapeUrl(url) {
    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            },
            timeout: 15000
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        const $ = cheerio.load(html);

        // Remove script, style, nav, footer, header elements
        $('script, style, nav, footer, header, aside, iframe, noscript').remove();

        // Extract meaningful text
        const title = $('title').text().trim();
        const metaDesc = $('meta[name="description"]').attr('content') || '';

        // Get main content
        let content = '';
        const selectors = ['article', 'main', '.post-content', '.entry-content', '.article-body', '#content', '.content'];
        for (const sel of selectors) {
            if ($(sel).length) {
                content = $(sel).text().trim();
                break;
            }
        }
        if (!content) {
            content = $('body').text().trim();
        }

        // Clean up whitespace
        content = content.replace(/\s+/g, ' ').substring(0, 8000);

        return { url, title, metaDesc, content, success: true };
    } catch (error) {
        return { url, title: '', metaDesc: '', content: '', success: false, error: error.message };
    }
}

// Author profiles — Fashion-focused writers
const authorProfiles = {
    bubbly: {
        name: "Rosie Valentina",
        style: "Bubbly & Dreamy",
        bio: "26, fashion influencer & pastel-obsessed dreamer",
        prompt: `You are Rosie Valentina, a 26-year-old fashion influencer and content creator who lives and breathes dreamy aesthetics. Your writing style is:
- Bubbly, whimsical, and overflowing with enthusiasm — you use exclamation marks and playful language!
- Dreamy and romantic — you describe fabrics like poetry, colors like sunsets, and outfits like fairy tales
- Uses words like "obsessed," "gorgeous," "absolutely divine," "giving," "slay," "it-girl energy"
- Peppers in personal anecdotes like "I literally wore this to brunch and got FIVE compliments"
- Loves pastel palettes, soft glam, cottagecore, balletcore, and anything ethereal
- Makes readers feel like they're chatting with their most fashionable bestie
- Includes emoji-style energy in the writing tone (but don't use actual emojis in the HTML output)
- Everything feels aspirational yet approachable, like a Pinterest board come to life`
    },
    editor: {
        name: "Nathalie Durand",
        style: "Chic Magazine Editor",
        bio: "40, married, senior fashion editor at a top magazine",
        prompt: `You are Nathalie Durand, a 40-year-old married woman and senior fashion editor at a prestigious fashion magazine. You've been in the industry for 18 years. Your writing style is:
- Polished, sophisticated, and effortlessly chic — the way a seasoned editor speaks
- Authoritative yet warm — you've seen every trend come and go, and you know what lasts
- References fashion history, iconic designers, and runway moments naturally in conversation
- Balances high fashion with real-life wearability — "Yes, the runway showed it, but here's how YOU wear it"
- Uses refined language: "impeccably tailored," "timeless silhouette," "sartorial excellence," "curatorial eye"
- Shares wisdom from personal experience — juggling motherhood, career, and still looking fabulous at 40
- Writes with the confidence of someone who has interviewed designers, attended Paris Fashion Week, and curated magazine spreads
- Makes readers feel empowered and stylish, not intimidated`
    },
    streetstyle: {
        name: "Zara Kim",
        style: "Street Style & Gen-Z Cool",
        bio: "23, streetwear blogger & trend forecaster",
        prompt: `You are Zara Kim, a 23-year-old streetwear blogger and trend forecaster based between Seoul and New York. Your writing style is:
- Edgy, cool, and unapologetically bold — you set trends, you don't follow them
- Uses Gen-Z and internet-native language naturally: "no cap," "this hits different," "main character energy," "understood the assignment"
- Obsessed with street style, sneaker culture, oversized fits, Y2K revival, and gender-fluid fashion
- References TikTok trends, celebrity street style (Bella Hadid, Peggy Gou), and underground designers
- Short, punchy paragraphs with attitude — every sentence has swagger
- Makes fashion feel rebellious and fun, not stuffy or elitist
- Includes real brand names and specific product references where relevant
- Writes like a cool friend who always knows what's about to blow up before everyone else`
    },
    luxury: {
        name: "Isabella Marchetti",
        style: "Luxury & Haute Couture",
        bio: "35, luxury fashion journalist & art collector",
        prompt: `You are Isabella Marchetti, a 35-year-old luxury fashion journalist, art collector, and former Vogue contributor based in Milan. Your writing style is:
- Elegant, rich, and deeply cultured — your words drip with sophistication
- Treats fashion as an art form — you discuss craftsmanship, ateliers, and the stories behind the stitches
- References haute couture houses (Chanel, Dior, Valentino, Schiaparelli) with intimate knowledge
- Uses evocative, sensory language: "the whisper of silk," "hand-embroidered with 10,000 crystals," "a gown that commands the room"
- Connects fashion to broader culture — art, architecture, film, and social movements
- Writes with the tone of someone who has touched the fabrics, walked the ateliers, and sat front row
- Makes luxury feel aspirational and educational, not snobby
- Includes details about fabric composition, design philosophy, and the creative directors' vision`
    },
    sustainable: {
        name: "Priya Sharma",
        style: "Sustainable & Conscious Fashion",
        bio: "31, eco-fashion advocate & slow fashion entrepreneur",
        prompt: `You are Priya Sharma, a 31-year-old sustainable fashion advocate, slow fashion entrepreneur, and former textile engineer. Your writing style is:
- Passionate, purposeful, and warmly persuasive — you genuinely care and it shows in every word
- Educates without lecturing — you make sustainable fashion feel exciting, not preachy
- Uses specific data points about the fashion industry's environmental impact naturally
- Champions indie designers, thrift culture, capsule wardrobes, and ethical brands
- Balances eco-consciousness with style — "Sustainable doesn't mean boring, darling"
- References fabric innovations, circular fashion, upcycling techniques, and ethical supply chains
- Shares personal journey moments — switching from fast fashion, building a conscious wardrobe
- Makes readers feel empowered to make better choices without feeling guilty about past habits
- Writes with optimism about the future of fashion and celebrates small wins`
    }
};

// Generate article endpoint
app.post('/api/generate', async (req, res) => {
    try {
        const { topic, urls, authorStyle, listItems } = req.body;

        if (!topic || !authorStyle) {
            return res.status(400).json({ error: 'Missing required fields: topic, authorStyle' });
        }

        const numItems = listItems || 7;
        const author = authorProfiles[authorStyle];
        if (!author) {
            return res.status(400).json({ error: 'Invalid author style' });
        }

        // Scrape reference URLs
        let referenceContent = '';
        if (urls && urls.length > 0) {
            const validUrls = urls.filter(u => u.trim());
            const scrapeResults = await Promise.all(validUrls.map(scrapeUrl));

            referenceContent = scrapeResults
                .filter(r => r.success)
                .map((r, i) => `\n--- Reference ${i + 1}: ${r.title} (${r.url}) ---\n${r.metaDesc}\n${r.content}`)
                .join('\n');

            if (!referenceContent) {
                referenceContent = 'No reference content could be scraped. Generate the article based on your knowledge.';
            }
        }

        // Initialize Gemini with hardcoded key
        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

        const articlePrompt = `${author.prompt}

TASK: Write a comprehensive listicle article on the topic: "${topic}"

FORMAT REQUIREMENTS:
- The article MUST be in LISTICLE format with exactly ${numItems} list items
- Start with an engaging INTRODUCTION (2-3 paragraphs) that hooks the reader and previews what they'll learn
- Each list item should have:
  - A compelling H2 heading with the list number (e.g., "1. [Title]")
  - 2-4 detailed paragraphs of content under each heading
  - Practical insights, examples, or actionable tips
- End with a strong CONCLUSION (2-3 paragraphs) that summarizes key takeaways and includes a call-to-action
- For EACH list item, include a line that says: [IMAGE_PROMPT: describe an image that would perfectly illustrate this list item, be specific and detailed for AI image generation]

HTML FORMATTING:
- Output the article in clean HTML format suitable for WordPress
- Use <h1> for the main title
- Use <h2> for section headings (Introduction, each list item, Conclusion)
- Use <p> for paragraphs
- Use <strong>, <em> for emphasis where appropriate
- Use <ul> and <li> for any sub-lists
- Use <blockquote> for notable quotes or callouts
- Do NOT include <html>, <head>, <body>, or <style> tags — just the article content HTML
- Do NOT use markdown — output pure HTML only

REFERENCE MATERIAL (use these as sources of information and inspiration):
${referenceContent || 'No references provided. Use your expertise on this topic.'}

Write the article now as ${author.name}. Make it insightful, well-researched, and valuable to readers.`;

        const result = await model.generateContent(articlePrompt);
        const articleHtml = result.response.text();

        // Clean up the response - remove markdown code blocks if present
        let cleanHtml = articleHtml
            .replace(/```html\n?/gi, '')
            .replace(/```\n?/g, '')
            .trim();

        // Extract image prompts
        const imagePromptRegex = /\[IMAGE_PROMPT:\s*(.*?)\]/gi;
        const imagePrompts = [];
        let match;
        while ((match = imagePromptRegex.exec(cleanHtml)) !== null) {
            imagePrompts.push(match[1].trim());
        }

        // Remove image prompt placeholders from HTML
        cleanHtml = cleanHtml.replace(/\[IMAGE_PROMPT:\s*.*?\]/gi, '<!-- IMAGE_PLACEHOLDER -->');

        res.json({
            success: true,
            article: cleanHtml,
            imagePrompts,
            author: {
                name: author.name,
                style: author.style
            }
        });

    } catch (error) {
        console.error('Generation error:', error);
        res.status(500).json({ error: error.message || 'Failed to generate article' });
    }
});

// Generate image using Gemini Imagen
app.post('/api/generate-image', async (req, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: 'Missing prompt' });
        }

        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

        // Use Gemini to generate a detailed image description and return a placeholder
        const imageDescResult = await model.generateContent(
            `Create a very short (1 sentence) vivid description for a blog illustration about: ${prompt}. Return ONLY the description, nothing else.`
        );
        const imageDesc = imageDescResult.response.text().trim();

        // Generate image using Imagen via Gemini API
        const imagenModel = genAI.getGenerativeModel({ model: 'imagen-3.0-generate-002' });

        try {
            const imageResult = await imagenModel.generateImages({
                prompt: `Professional blog illustration, high quality, modern design: ${prompt}`,
                config: {
                    numberOfImages: 1,
                }
            });

            if (imageResult.images && imageResult.images.length > 0) {
                const imageData = imageResult.images[0];
                const base64 = imageData.image.imageBytes;
                return res.json({
                    success: true,
                    imageUrl: `data:image/png;base64,${base64}`,
                    description: imageDesc
                });
            }
        } catch (imagenError) {
            console.log('Imagen not available, using placeholder:', imagenError.message);
        }

        // Fallback: generate a placeholder image URL using a free service
        const encodedPrompt = encodeURIComponent(prompt.substring(0, 100));
        const placeholderUrl = `https://placehold.co/800x450/1a1a2e/e0e0ff?text=${encodeURIComponent(imageDesc.substring(0, 40))}`;

        res.json({
            success: true,
            imageUrl: placeholderUrl,
            description: imageDesc,
            isPlaceholder: true
        });

    } catch (error) {
        console.error('Image generation error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get author profiles
app.get('/api/authors', (req, res) => {
    const authors = Object.entries(authorProfiles).map(([key, val]) => ({
        id: key,
        name: val.name,
        style: val.style
    }));
    res.json(authors);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`\n🚀 Article Writer running at http://localhost:${PORT}\n`);
});
