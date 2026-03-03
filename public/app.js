// =============================
// FashionForge AI — App Logic
// =============================

const API_BASE = '';

// --- State ---
let selectedAuthor = null;
let generatedArticle = null;
let articleImagePrompts = [];
let articleMeta = {};

// --- Author Data (Fashion-focused) ---
const authorData = [
    {
        id: 'bubbly',
        name: 'Rosie Valentina',
        style: 'Bubbly & Dreamy',
        bio: '26, fashion influencer & pastel-obsessed dreamer',
        emoji: '🌸',
        gradient: 'linear-gradient(135deg, #f9a8d4, #c084fc)',
        color: '#f9a8d4'
    },
    {
        id: 'editor',
        name: 'Nathalie Durand',
        style: 'Chic Magazine Editor',
        bio: '40, married, senior editor at a top fashion magazine',
        emoji: '👠',
        gradient: 'linear-gradient(135deg, #818cf8, #6366f1)',
        color: '#818cf8'
    },
    {
        id: 'streetstyle',
        name: 'Zara Kim',
        style: 'Street Style & Gen-Z Cool',
        bio: '23, streetwear blogger & trend forecaster',
        emoji: '🔥',
        gradient: 'linear-gradient(135deg, #fbbf24, #f97316)',
        color: '#fbbf24'
    },
    {
        id: 'luxury',
        name: 'Isabella Marchetti',
        style: 'Luxury & Haute Couture',
        bio: '35, luxury fashion journalist & art collector',
        emoji: '💎',
        gradient: 'linear-gradient(135deg, #e879f9, #a855f7)',
        color: '#e879f9'
    },
    {
        id: 'sustainable',
        name: 'Priya Sharma',
        style: 'Sustainable & Conscious Fashion',
        bio: '31, eco-fashion advocate & slow fashion entrepreneur',
        emoji: '🌿',
        gradient: 'linear-gradient(135deg, #34d399, #059669)',
        color: '#34d399'
    }
];

// --- DOM Elements ---
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// --- Initialize ---
document.addEventListener('DOMContentLoaded', () => {
    renderAuthors();
    setupNavigation();
    setupFormHandlers();
    setupGenerateButton();
    setupPreviewActions();
});

// --- Navigation ---
function setupNavigation() {
    $$('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const sectionId = btn.dataset.section;
            $$('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            $$('.section').forEach(s => s.classList.remove('active'));
            $(`#section-${sectionId}`).classList.add('active');
        });
    });
}

// --- Render Authors ---
function renderAuthors() {
    const grid = $('#author-grid');
    grid.innerHTML = authorData.map(author => `
    <div class="author-card" data-id="${author.id}" style="--author-gradient: ${author.gradient}">
      <div class="author-avatar" style="background: ${author.gradient}">${author.emoji}</div>
      <div class="author-info">
        <div class="author-name">${author.name}</div>
        <div class="author-style">${author.style}</div>
        <div class="author-bio">${author.bio}</div>
      </div>
      <div class="author-check">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
    </div>
  `).join('');

    $$('.author-card').forEach(card => {
        card.addEventListener('click', () => {
            $$('.author-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            selectedAuthor = card.dataset.id;
            updateGenerateButton();
        });
    });
}

// --- Form Handlers ---
function setupFormHandlers() {
    // Topic input
    $('#topic').addEventListener('input', updateGenerateButton);

    // List count slider
    const rangeInput = $('#list-count');
    const rangeValue = $('#list-count-value');
    rangeInput.addEventListener('input', () => {
        rangeValue.textContent = rangeInput.value;
    });

    // URL management
    setupUrlInputs();
}

function setupUrlInputs() {
    const addBtn = $('#add-url-btn');

    addBtn.addEventListener('click', () => {
        const container = $('#urls-container');
        const index = container.children.length;
        const row = document.createElement('div');
        row.className = 'url-input-row';
        row.innerHTML = `
      <input type="url" class="url-input" placeholder="https://example.com/article" data-index="${index}">
      <button class="url-remove-btn" title="Remove">×</button>
    `;
        container.appendChild(row);

        row.querySelector('.url-remove-btn').addEventListener('click', () => {
            row.style.animation = 'slideDown 0.2s ease reverse';
            setTimeout(() => row.remove(), 200);
        });
    });
}

// --- Generate Button ---
function updateGenerateButton() {
    const topic = $('#topic').value.trim();
    const btn = $('#generate-btn');
    btn.disabled = !topic || !selectedAuthor;
}

function setupGenerateButton() {
    $('#generate-btn').addEventListener('click', generateArticle);
}

async function generateArticle() {
    const topic = $('#topic').value.trim();
    const listItems = parseInt($('#list-count').value);
    const btn = $('#generate-btn');

    // Collect URLs
    const urls = [];
    $$('.url-input').forEach(input => {
        if (input.value.trim()) urls.push(input.value.trim());
    });

    // Show loading state
    btn.querySelector('.generate-btn-content').style.display = 'none';
    btn.querySelector('.generate-btn-loading').style.display = 'flex';
    btn.disabled = true;

    try {
        const response = await fetch(`${API_BASE}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                topic,
                urls,
                authorStyle: selectedAuthor,
                listItems
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to generate article');
        }

        generatedArticle = data.article;
        articleImagePrompts = data.imagePrompts || [];
        articleMeta = data.author;

        // Show preview
        displayArticle(generatedArticle, articleMeta);
        showToast('Article generated successfully!', 'success');

        // Switch to preview tab
        $('#nav-preview').click();

    } catch (error) {
        showToast(error.message, 'error');
        console.error(error);
    } finally {
        btn.querySelector('.generate-btn-content').style.display = 'flex';
        btn.querySelector('.generate-btn-loading').style.display = 'none';
        btn.disabled = false;
        updateGenerateButton();
    }
}

// --- Display Article ---
function displayArticle(html, author) {
    $('#empty-state').style.display = 'none';
    $('#preview-wrapper').style.display = 'block';
    $('#preview-author').textContent = `By ${author.name} — ${author.style}`;
    $('#preview-date').textContent = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    // Replace image placeholders with styled placeholders
    let processedHtml = html.replace(/<!-- IMAGE_PLACEHOLDER -->/g, () => {
        return `<div class="image-placeholder" data-image-index>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
      Click "Generate Images" to add illustrations
    </div>`;
    });

    $('#article-preview').innerHTML = processedHtml;

    // Index the placeholders
    $$('.image-placeholder').forEach((ph, i) => {
        ph.dataset.imageIndex = i;
    });
}

// --- Preview Actions ---
function setupPreviewActions() {
    // Copy HTML
    $('#copy-html-btn').addEventListener('click', async () => {
        if (!generatedArticle) return;

        const articleEl = $('#article-preview');
        const htmlContent = articleEl.innerHTML;

        // Clean the HTML for WordPress
        let wpHtml = htmlContent
            .replace(/<div class="image-placeholder"[^>]*>[\s\S]*?<\/div>/g, '')  // Remove unfilled placeholders
            .replace(/\s+/g, ' ')
            .trim();

        try {
            await navigator.clipboard.writeText(wpHtml);
            const btn = $('#copy-html-btn');
            btn.classList.add('success');
            btn.querySelector('span') && (btn.querySelector('span').textContent = 'Copied!');
            showToast('HTML copied to clipboard!', 'success');
            setTimeout(() => {
                btn.classList.remove('success');
                btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy HTML`;
            }, 2000);
        } catch (err) {
            showToast('Failed to copy. Try selecting manually.', 'error');
        }
    });

    // Copy plain text
    $('#copy-text-btn').addEventListener('click', async () => {
        if (!generatedArticle) return;

        const articleEl = $('#article-preview');
        const textContent = articleEl.innerText;

        try {
            await navigator.clipboard.writeText(textContent);
            showToast('Plain text copied to clipboard!', 'success');
        } catch (err) {
            showToast('Failed to copy. Try selecting manually.', 'error');
        }
    });

    // Generate images
    $('#generate-images-btn').addEventListener('click', generateImages);
}

async function generateImages() {
    if (!articleImagePrompts.length) {
        showToast('No image prompts found in article.', 'error');
        return;
    }

    const btn = $('#generate-images-btn');
    btn.classList.add('loading');
    btn.innerHTML = `<div class="spinner" style="width:16px;height:16px;border-width:2px"></div> Generating...`;

    const placeholders = $$('.image-placeholder');

    for (let i = 0; i < articleImagePrompts.length && i < placeholders.length; i++) {
        const placeholder = placeholders[i];
        placeholder.classList.add('loading');
        placeholder.innerHTML = `<div class="spinner" style="width:20px;height:20px;border-width:2px"></div> Generating image ${i + 1}/${articleImagePrompts.length}...`;

        try {
            const response = await fetch(`${API_BASE}/api/generate-image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: articleImagePrompts[i]
                })
            });

            const data = await response.json();

            if (data.success) {
                placeholder.classList.remove('loading');
                placeholder.classList.add('loaded');
                placeholder.innerHTML = `<img src="${data.imageUrl}" alt="${data.description}" style="width:100%;border-radius:12px;">`;
            } else {
                throw new Error(data.error);
            }
        } catch (err) {
            placeholder.classList.remove('loading');
            placeholder.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text-muted)">
        <p>⚠️ Could not generate image</p>
        <p style="font-size:0.8rem;margin-top:4px">${err.message}</p>
      </div>`;
        }
    }

    btn.classList.remove('loading');
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg> Generate Images`;

    showToast('Images generated!', 'success');
}

// --- Toast ---
function showToast(message, type = 'info') {
    const container = $('#toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✅',
        error: '❌',
        info: 'ℹ️'
    };

    toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span> ${message}`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}
