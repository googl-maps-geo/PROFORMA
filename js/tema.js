(function () {
    'use strict';

    const KEY = 'proforma-theme';
    const vars = {
        '--neon-bg': '#f7fbff',
        '--neon-panel': 'rgba(255, 255, 255, 0.88)',
        '--neon-primary': '#14b8ff',
        '--neon-secondary': '#8b5cf6',
        '--neon-accent': '#06d6a0',
        '--neon-danger': '#ff3864',
        '--neon-text': '#102035',
        '--neon-muted': '#5b6b7c'
    };
    const named = {
        white: [255,255,255], black: [0,0,0], red: [255,0,0], green: [0,128,0],
        blue: [0,0,255], gray: [128,128,128], grey: [128,128,128],
        orange: [255,165,0], yellow: [255,255,0], silver: [192,192,192],
        darkgray: [169,169,169], darkgrey: [169,169,169], lightgray: [211,211,211],
        lightgrey: [211,211,211], dimgray: [105,105,105], dimgrey: [105,105,105],
        whitesmoke: [245,245,245], purple: [128,0,128], darkred: [139,0,0],
        darkgreen: [0,100,0], darkblue: [0,0,139], navy: [0,0,128],
        teal: [0,128,128], maroon: [128,0,0], gold: [255,215,0],
        pink: [255,192,203], crimson: [220,20,60], gainsboro: [220,220,220],
        aliceblue: [240,248,255], ivory: [255,255,240], tomato: [255,99,71]
    };
    const colorPattern = new RegExp(
        'url\\((?:[^()]|\\([^()]*\\))*\\)|#[0-9a-fA-F]{8}\\b|#[0-9a-fA-F]{6}\\b|#[0-9a-fA-F]{4}\\b|#[0-9a-fA-F]{3}\\b|rgba?\\([^)]*\\)|hsla?\\([^)]*\\)|\\b(?:' +
        Object.keys(named).sort((a,b) => b.length-a.length).join('|') + ')\\b', 'gi'
    );

    function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r,g,b), min = Math.min(r,g,b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2-max-min) : d / (max+min);
            if (max === r) h = (g-b)/d + (g < b ? 6 : 0);
            else if (max === g) h = (b-r)/d + 2;
            else h = (r-g)/d + 4;
            h /= 6;
        }
        return [h*360, s, l];
    }

    function hslToRgb(h, s, l) {
        h = ((h % 360) + 360) % 360 / 360;
        if (s === 0) return [l*255, l*255, l*255].map(Math.round);
        const q = l < 0.5 ? l*(1+s) : l+s-l*s;
        const p = 2*l-q;
        const f = function (t) {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1/6) return p+(q-p)*6*t;
            if (t < 1/2) return q;
            if (t < 2/3) return p+(q-p)*(2/3-t)*6;
            return p;
        };
        return [f(h+1/3), f(h), f(h-1/3)].map(v => Math.round(v*255));
    }

    function parse(c) {
        const lower = c.toLowerCase();
        if (named[lower]) return named[lower].concat([1]);
        if (lower[0] === '#') {
            let h = lower.slice(1);
            if (h.length === 3 || h.length === 4) h = h.split('').map(x => x+x).join('');
            if (h.length !== 6 && h.length !== 8) return null;
            return [0,2,4].map(i => parseInt(h.slice(i,i+2),16)).concat([h.length === 8 ? parseInt(h.slice(6,8),16)/255 : 1]);
        }
        const m = lower.match(/^(rgba?|hsla?)\((.*)\)$/);
        if (!m) return null;
        const parts = m[2].replace(/\//g, ' ').replace(/,/g, ' ').trim().split(/\s+/);
        if (parts.length < 3) return null;
        let a = 1;
        if (parts[3] !== undefined) a = parts[3].endsWith('%') ? parseFloat(parts[3])/100 : parseFloat(parts[3]);
        if (m[1].startsWith('rgb')) {
            return parts.slice(0,3).map(v => v.endsWith('%') ? parseFloat(v)*2.55 : parseFloat(v)).concat([a]);
        }
        return hslToRgb(parseFloat(parts[0]), parseFloat(parts[1])/100, parseFloat(parts[2])/100).concat([a]);
    }

    function out(h, s, l, a) {
        const c = hslToRgb(h, s, l);
        if (a >= 0.999) return '#' + c.map(v => v.toString(16).padStart(2,'0')).join('');
        return 'rgba(' + c.join(',') + ',' + Number(a.toFixed(3)) + ')';
    }

    function convertColor(token, kind) {
        const c = parse(token);
        if (!c || c.some(Number.isNaN) || c[3] === 0) return token;
        let [h, s, l] = rgbToHsl(c[0], c[1], c[2]);
        const a = c[3];
        const neutral = s < 0.16;

        if (kind === 'background') {
            // Conservar los fondos oscuros de las ventanas modales.
            if (l < 0.25) return token;
            if (l >= 0.72) {
                const nh = neutral ? 216 : h;
                const ns = neutral ? 0.18 : clamp(s*0.55, 0.18, 0.38);
                if (l >= 0.985) return out(216, 0.20, 0.15, a);
                return out(nh, ns, clamp(0.15 + (1-l)*0.30, 0.15, 0.24), a);
            }
            // Los colores intensos de botones se suavizan para dar buen contraste.
            if (a < 0.35) return out(neutral ? 216 : h, s, clamp(l, 0.4, 0.6), a);
            if (l > 0.36) return out(neutral ? 216 : h, neutral ? 0.12 : Math.min(s, 0.72), clamp(l*0.62, 0.25, 0.36), a);
            return token;
        }
        if (kind === 'text') {
            if (l >= 0.85) return token;
            if (neutral || (l < 0.23 && s < 0.6)) {
                if (l < 0.30) return out(210, 0.20, 0.92, a);
                return out(210, 0.12, clamp(0.92-(l-0.30)*0.35, 0.72, 0.88), a);
            }
            if (l < 0.72) return out(h, clamp(s, 0.45, 0.95), clamp(0.74 + (1-l)*0.05, 0.74, 0.80), a);
            return token;
        }
        if (kind === 'border') {
            if (l >= 0.65) {
                if (a < 0.65 && !neutral) return out(h, s, 0.55, Math.min(a, 0.45));
                return out(neutral ? 216 : h, neutral ? 0.12 : 0.25, 0.32, a < 0.8 ? Math.max(a, 0.55) : a);
            }
            if (neutral && l < 0.30 && a < 0.5) return out(216, 0.12, 0.65, Math.max(a, 0.25));
            return token;
        }
        if (kind === 'shadow') {
            if (l > 0.75) return a >= 0.3 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.03)';
            return token;
        }
        return token;
    }

    function convert(value, kind) {
        let v = value.replace(/var\(\s*(--[\w-]+)\s*(?:,[^()]*)?\)/g, function (all, name) {
            return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : all;
        });
        return v.replace(colorPattern, function (token) {
            if (/^url/i.test(token)) return token;
            return convertColor(token, kind);
        });
    }

    function split(text, separator) {
        const parts = [];
        let depth = 0, quote = '', start = 0;
        for (let i=0; i<text.length; i++) {
            const ch = text[i];
            if (ch === '\\') { i++; continue; }
            if (quote) { if (ch === quote) quote = ''; continue; }
            if (ch === '"' || ch === "'") { quote = ch; continue; }
            if (ch === '(' || ch === '[') depth++;
            else if (ch === ')' || ch === ']') depth--;
            else if (ch === separator && depth === 0) {
                parts.push(text.slice(start,i));
                start = i+1;
            }
        }
        parts.push(text.slice(start));
        return parts;
    }

    function kindOf(prop) {
        if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' || prop === 'text-decoration-color') return 'text';
        if (prop === 'fill' || prop === 'stroke') return 'text';
        if (prop === 'background' || prop === 'background-color' || prop === 'background-image') return 'background';
        if (/^border(?:-(?:top|right|bottom|left))?(?:-color)?$/.test(prop) || prop === 'outline' || prop === 'outline-color') return 'border';
        if (prop === 'box-shadow' || prop === 'text-shadow') return 'shadow';
        if (prop === 'scrollbar-color' || prop === 'accent-color') return 'border';
        return null;
    }

    const arrow = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath fill=%27none%27 stroke=%27%23dce4ee%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27 stroke-width=%272%27 d=%27M2 5l6 6 6-6%27/%3E%3C/svg%3E")';

    function relevant(prop) {
        return kindOf(prop) !== null || prop === 'background-position' || prop === 'background-repeat' ||
            prop === 'background-size' || prop === 'background-clip' || prop === 'background-origin';
    }

    // Devuelve declaraciones separadas por prioridad original.
    function declarations(style) {
        const result = { normal: [], important: [] };
        let items = [];
        const raw = style.cssText || '';
        // Usar las propiedades abreviadas cuando hay variables CSS.
        if (raw.includes('var(')) {
            const shorthandNames = ['background','border','border-top','border-right','border-bottom','border-left','border-color','outline'];
            const used = new Set();
            // La serialización del navegador puede expandir algunas propiedades.
            split(raw, ';').forEach(function (decl) {
                const idx = decl.indexOf(':');
                if (idx < 0) return;
                const prop = decl.slice(0,idx).trim();
                let value = decl.slice(idx+1).trim();
                const important = /!\s*important\s*$/i.test(value);
                value = value.replace(/\s*!\s*important\s*$/i,'').trim();
                if (relevant(prop) && value && !value.includes('var(')) {
                    items.push({prop:prop, value:value, priority:important ? 'important' : ''});
                }
            });
            shorthandNames.forEach(function (prop) {
                const value = style.getPropertyValue(prop);
                if (value && value.includes('var(')) {
                    items.push({prop:prop, value:value, priority:style.getPropertyPriority(prop)});
                    used.add(prop);
                }
            });
            for (let i=0; i<style.length; i++) {
                const prop = style[i];
                const value = style.getPropertyValue(prop);
                if (relevant(prop) && value.includes('var(') && !items.some(it => it.prop === prop)) {
                    items.push({prop:prop, value:value, priority:style.getPropertyPriority(prop)});
                }
            }
        } else {
            // Conservar las propiedades completas y su orden original.
            split(raw, ';').forEach(function (decl) {
                const idx = decl.indexOf(':');
                if (idx < 0) return;
                const prop = decl.slice(0,idx).trim();
                let value = decl.slice(idx+1).trim();
                const important = /!\s*important\s*$/i.test(value);
                value = value.replace(/\s*!\s*important\s*$/i,'').trim();
                if (relevant(prop) && value) items.push({prop:prop,value:value,priority:important ? 'important' : ''});
            });
        }

        items.forEach(function (item) {
            let value = item.value;
            const kind = kindOf(item.prop);
            if (kind) value = convert(value, kind);
            if ((item.prop === 'background' || item.prop === 'background-image') && value.includes('%23343a40')) {
                value = value.replace(/url\([^)]*\)/, arrow);
            }
            result[item.priority === 'important' ? 'important' : 'normal'].push(item.prop + ':' + value + ' !important');
        });
        return result;
    }

    const exclusion = ':where(:not(.force-light-theme-for-capture, .force-light-theme-for-capture *, #tema-toggle, #tema-toggle *))';

    function scope(selector) {
        let s = selector.trim();
        if (!s || s === ':root' || s === 'html') return null;
        if (/^body(?![\w-])/.test(s)) s = 'body.dark' + s.slice(4);
        else if (/^html\s/.test(s)) s = s.replace(/^html\s+/, 'html ') ;
        else s = 'body.dark ' + s;

        // Insertar la exclusión antes del pseudoelemento final.
        const pseudo = s.match(/(::?(?:-webkit-[\w-]+|before|after|placeholder|marker|selection))$/);
        if (pseudo) {
            const end = s.length - pseudo[0].length;
            s = s.slice(0,end) + exclusion + s.slice(end);
        } else {
            s += exclusion;
        }
        if (s.startsWith('html ')) s = s.replace(/^html\s+body/, 'html body.dark');
        return s;
    }

    let baseSheet = null, inlineSheet = null;
    let initialized = false, observer = null;
    let built = false;
    const cache = new Map();
    const inlineRules = new Map();
    const elementKeys = new WeakMap();
    const encodedCache = new Map();
    let nextId = 1;
    let inlineDirty = false;

    function makeSheet(name) {
        if ('adoptedStyleSheets' in document && typeof CSSStyleSheet !== 'undefined') {
            try {
                const sheet = new CSSStyleSheet();
                sheet.media = 'screen';
                document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
                return {set:function (css) { sheet.replaceSync(css); }};
            } catch (e) { /* Usar una etiqueta style en navegadores anteriores. */ }
        }
        const el = document.createElement('style');
        el.id = name;
        el.media = 'screen';
        el.setAttribute('data-tema-generado', '');
        document.head.appendChild(el);
        return {set:function (css) { el.textContent = css; }};
    }

    function compile(rules, groups) {
        let normal = '', important = '';
        for (const rule of Array.from(rules)) {
            if (rule.selectorText && rule.style) {
                if (rule.selectorText.includes('#tema-toggle') || rule.selectorText.includes('force-light-theme-for-capture')) continue;
                const d = declarations(rule.style);
                const selectors = split(rule.selectorText, ',').map(scope).filter(Boolean).join(',');
                if (!selectors) continue;
                if (d.normal.length) normal += selectors + '{' + d.normal.join(';') + '}';
                if (d.important.length) important += selectors + '{' + d.important.join(';') + '}';
            } else if (rule.cssRules && (rule.media || rule.conditionText) && rule.type !== 7) {
                const condition = rule.media ? rule.media.mediaText : rule.conditionText;
                if (/print/i.test(condition)) continue;
                const child = compile(rule.cssRules);
                const prefix = rule.media ? '@media ' : '@supports ';
                if (child.normal) normal += prefix + condition + '{' + child.normal + '}';
                if (child.important) important += prefix + condition + '{' + child.important + '}';
            }
        }
        return {normal:normal, important:important};
    }

    function baseCSS() {
        return `
        @layer tema-oscuro-ajustes, tema-oscuro-importante, tema-oscuro-inline, tema-oscuro-hojas, tema-oscuro-base;
        @layer tema-oscuro-base {
          html:has(body.dark) { background:#11151c; color-scheme:dark; }
          body.dark {
            --neon-bg:#11151c;
            --neon-panel:#1d2430;
            --neon-text:#edf1f7;
            --neon-muted:#b8c3d1;
            --tema-fondo:#11151c;
            --tema-superficie:#1d2430;
            --tema-campo:#151b25;
            --tema-texto:#edf1f7;
            --tema-borde:#465365;
            background-color:var(--tema-fondo) !important;
            color:var(--tema-texto) !important;
            color-scheme:dark;
          }
          body.dark *${exclusion} { }
          body.dark :where(input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]), select, textarea)${exclusion} {
            background-color:var(--tema-campo) !important;
            color:var(--tema-texto) !important;
          }
          body.dark :where(option, optgroup) {
            background-color:#1d2430 !important;
            color:#edf1f7 !important;
          }
          body.dark *${exclusion}::placeholder { color:#aab6c5 !important; opacity:1; }
          body.dark input${exclusion}, body.dark select${exclusion}, body.dark textarea${exclusion} { accent-color:#55bdf5; }
          body.dark input${exclusion}:-webkit-autofill {
            -webkit-text-fill-color:#edf1f7 !important;
            -webkit-box-shadow:0 0 0 1000px #151b25 inset !important;
          }

          body.dark${exclusion}, body.dark *${exclusion} {
            scrollbar-color:#4b586a #1d2430;
          }
        } 

        /* Ajustes finales del modo oscuro; la imagen exportada sigue siendo clara. */
        @layer tema-oscuro-ajustes {
          body.dark{background:#0f141c !important;color:#f1f5fa !important;--neon-bg:#0f141c !important;--neon-panel:#242f3e !important;--tema-fondo:#0f141c !important;--tema-superficie:#242f3e !important;--tema-campo:#151d29 !important;--tema-borde:#4b5d73 !important;}
          body.dark #main-title${exclusion},body.dark #proforma img[src="logo.png"]${exclusion}{background:transparent !important;padding:0 !important;box-shadow:none !important;filter:brightness(1.3) drop-shadow(0 0 1px rgba(220,232,255,.65)) drop-shadow(0 0 3px rgba(220,232,255,.25)) !important;}
          body.dark .panel-translucido${exclusion},body.dark #proforma${exclusion},body.dark .top-quoted-panel${exclusion},body.dark #inventory-view${exclusion},body.dark #materiales-view${exclusion},body.dark #modal-tarjeta > div${exclusion},body.dark #calculator${exclusion},body.dark .voice-floating-btn${exclusion}{background:#242f3e !important;color:#f1f5fa !important;border:1px solid #4b5d73 !important;box-shadow:0 6px 20px rgba(0,0,0,.28) !important;}
          body.dark .formulario${exclusion}{background:#242f3e !important;border-radius:12px !important;border:1px solid #4b5d73 !important; box-sizing:border-box !important; padding:12px 10px !important; margin-bottom:14px !important; box-shadow:0 6px 20px rgba(0,0,0,.28) !important;}
          body.dark select${exclusion},body.dark input[type="text"]${exclusion},body.dark input[type="number"]${exclusion},body.dark input[type="password"]${exclusion},body.dark input:not([type])${exclusion},body.dark textarea${exclusion},body.dark .editing-input${exclusion}{background-color:#151d29 !important;color:#f3f6fb !important;}
          body.dark #nombreCliente${exclusion}{border:1.5px solid #60748c !important;}
          body.dark #nombreProducto${exclusion},body.dark #precioProducto${exclusion}{background:linear-gradient(#151d29,#151d29) padding-box, linear-gradient(to right,#9b7bef,#cda15d) border-box !important;color:#f5f7fb !important;}
          body.dark input[type="text"]:not(#nombreProducto):focus${exclusion},body.dark input[type="number"]:not(#precioProducto):focus${exclusion},body.dark input[type="password"]:focus${exclusion},body.dark select:focus${exclusion}{border-color:#55c8ff !important;}
          body.dark #resultados-busqueda${exclusion}{background:#1a2432 !important;border-color:#4b627b !important;}
          body.dark #resultados-busqueda .rb-item:last-child${exclusion}{border-bottom:none !important;}
          body.dark #resultados-busqueda .rb-item.sel${exclusion},body.dark #resultados-busqueda .rb-item:hover${exclusion}{background:#2c435b !important;}
          body.dark #resultados-busqueda .rb-precio${exclusion}{color:#a5efd0 !important;}
          body.dark .suc-tag-E${exclusion}{background:#147a40 !important;color:#fff !important;}
          body.dark table${exclusion}{background:#1b2533 !important;color:#f1f5fa !important;}
          body.dark th${exclusion}{background:#194f83 !important;color:#fff !important;}
          body.dark #proforma td${exclusion}{color:#f3f6fb !important;}
          body.dark #proforma .letra-sucursal-M${exclusion}{color:#95c1f3 !important;}
          body.dark #proforma .letra-sucursal-E${exclusion}{color:#aae0ad !important;}
          body.dark #total${exclusion},body.dark #contenedorTotalTarjeta${exclusion},body.dark #contenedorTotalTarjeta *${exclusion},body.dark #rt-total${exclusion}{color:#8ff0c6 !important;}
          body.dark .proforma-action-btn:not(.glass-action-btn)${exclusion},body.dark .action-button${exclusion}{box-shadow:0 2px 8px rgba(0,0,0,.28), 0 0 0 1px rgba(156,177,202,.38) !important;}
          body.dark .proforma-action-btn:not(.glass-action-btn):hover${exclusion},body.dark .action-button:hover${exclusion}{box-shadow:0 4px 12px rgba(0,0,0,.35), 0 0 0 2px rgba(150,205,245,.7) !important;}
          body.dark .btn-verde${exclusion},body.dark #accederBtn${exclusion}{background:linear-gradient(180deg,#18772f,#12632a) !important;color:#fff !important;}
          body.dark .btn-azul${exclusion}{background:linear-gradient(180deg,#1b5d9e,#12518f) !important;color:#fff !important;}
          body.dark #open-saved-inventory-btn${exclusion},body.dark #btn-calcular-tarjeta${exclusion}{background:#455365 !important;color:#fff !important;}
          body.dark .btn-celeste${exclusion}{background:linear-gradient(180deg,#18576e,#164d68) !important;color:#fff !important;}
          body.dark .btn-rojo${exclusion},body.dark #cerrar-modal-tarjeta${exclusion}{background:#9d2942 !important;color:#fff !important;}
          body.dark .glass-action-btn${exclusion}{background:#242f3e !important;border-color:#4b5d73 !important;color:#dceafa !important;}
          body.dark .glass-action-btn:hover${exclusion}{background:#2e3d50 !important;color:#fff !important;}
          body.dark .top-quoted-product-chip${exclusion}{background:#1a2432 !important;color:#f1f5fa !important;}
          body.dark #autosave-indicator${exclusion}{background:#126b50 !important;color:#fff !important;}
          body.dark #modal-vendedor > div${exclusion}{background:rgba(3,7,13,.72) !important;}
          body.dark #modal-vendedor > div > div${exclusion}{background:#242f3e !important;border:1px solid #4b5d73 !important;border-radius:14px !important;padding:20px 28px !important;box-shadow:0 12px 36px rgba(0,0,0,.45) !important;}
          body.dark #modal-vendedor > div > div > div:first-child${exclusion}{color:#f3f6fb !important;text-shadow:none !important;}
          body.dark #vendedor-btn-list button${exclusion}{background:#185d87 !important;color:#fff !important;}
          body.dark #modalVendedorCancelar${exclusion}{background:#a43d2b !important;color:#fff !important;}
          body.dark #add-new-inventory-item-btn${exclusion}{background:#126b50 !important;color:#fff !important;}
          body.dark #pause-btn${exclusion}{background:#51431c !important;color:#ffe9a8 !important;}
          body.dark .inventory-tab.active${exclusion}{background:#303e51 !important;border-color:#52667e !important;color:#fff !important;}
        }
        body.dark .force-light-theme-for-capture {
            --neon-bg:#f7fbff;
            --neon-panel:rgba(255,255,255,0.88);
            --neon-primary:#14b8ff;
            --neon-secondary:#8b5cf6;
            --neon-accent:#06d6a0;
            --neon-danger:#ff3864;
            --neon-text:#102035;
            --neon-muted:#5b6b7c;
            color:initial;
            color-scheme:light;
        }
        `;
    }

    function build() {
        if (built) return;
        if (!baseSheet) {
            baseSheet = makeSheet('tema-oscuro-hojas');
            inlineSheet = makeSheet('tema-oscuro-inline');
        }
        let normal = '', important = '';
        for (const sheet of Array.from(document.styleSheets)) {
            const owner = sheet.ownerNode;
            if (!owner || owner.tagName !== 'STYLE' || owner.hasAttribute('data-tema-generado')) continue;
            const d = compile(sheet.cssRules);
            normal += d.normal;
            important += d.important;
        }
        baseSheet.set(baseCSS() +
            '\n@layer tema-oscuro-hojas {' + normal + '}' +
            '\n@layer tema-oscuro-importante {' + important + '}');
        built = true;
    }

    function processElement(el) {
        if (!(el instanceof Element)) return;
        if (el.id === 'tema-toggle') return;
        const style = el.getAttribute('style');
        let key = '';
        if (style && /background|color|border|shadow|outline|fill|stroke/i.test(style)) {
            key = encodedCache.get(style);
            if (key === undefined) {
                const d = declarations(el.style);
                const all = d.normal.concat(d.important);
                if (all.length) {
                    key = String(nextId++);
                    inlineRules.set(key, 'body.dark [data-tema-oscuro="' + key + '"]' + exclusion + '{' + all.join(';') +
                        (d.normal.length && el.tagName === 'SELECT' ? '' : '') + '}');
                    inlineDirty = true;
                } else key = '';
                encodedCache.set(style, key);
            }
        }
        if (key) {
            if (el.getAttribute('data-tema-oscuro') !== key) el.setAttribute('data-tema-oscuro', key);
        } else if (el.hasAttribute('data-tema-oscuro')) {
            el.removeAttribute('data-tema-oscuro');
        }
        elementKeys.set(el, key);
    }

    function scan(node) {
        if (!node || node.nodeType !== 1) return;
        processElement(node);
        if (node.firstElementChild) {
            node.querySelectorAll('[style],[data-tema-oscuro]').forEach(processElement);
        }
    }

    function flushInline() {
        if (!inlineDirty || !inlineSheet) return;
        inlineSheet.set('@layer tema-oscuro-inline {' + Array.from(inlineRules.values()).join('\n') + '}');
        inlineDirty = false;
    }

    function activate() {
        if (!document.body) return;
        build();
        scan(document.body);
        flushInline();
        if (!observer && window.MutationObserver) {
            observer = new MutationObserver(function (mutations) {
                if (!document.body.classList.contains('dark')) return;
                mutations.forEach(function (m) {
                    if (m.type === 'attributes') processElement(m.target);
                    else m.addedNodes.forEach(scan);
                });
                flushInline();
            });
            observer.observe(document.documentElement, {childList:true, subtree:true, attributes:true, attributeFilter:['style']});
        }
    }

    function savedDark() {
        try { return localStorage.getItem(KEY) === 'dark'; }
        catch (e) { return false; }
    }

    let transitionTimer = null;
    function apply(dark, save, animate) {
        const body = document.body;
        if (!body) return;
        if (dark) activate();
        if (animate) {
            body.classList.add('tema-transicion');
            clearTimeout(transitionTimer);
            transitionTimer = setTimeout(function () { body.classList.remove('tema-transicion'); }, 360);
        }
        body.classList.toggle('dark', dark);
        const toggle = document.getElementById('tema-toggle');
        if (toggle) {
            toggle.setAttribute('aria-checked', dark ? 'true' : 'false');
            toggle.title = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
        }
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', dark ? '#11151c' : '#ffffff');
        if (save) {
            try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) {}
        }
    }

    function init() {
        if (initialized) return;
        initialized = true;
        apply(savedDark(), false, false);
        const toggle = document.getElementById('tema-toggle');
        if (toggle) toggle.addEventListener('click', function () {
            apply(!document.body.classList.contains('dark'), true, true);
        });
    }

    window.TemaProforma = {
        iniciar: init,
        actualizar: function () {
            if (document.body && document.body.classList.contains('dark')) activate();
        }
    };

    // Evitar el destello claro mientras se carga la página.
    const draft = localStorageAvailable();
    function localStorageAvailable() { return savedDark(); }
    if (draft) document.documentElement.classList.add('tema-inicial-oscuro');

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            init();
            document.documentElement.classList.remove('tema-inicial-oscuro');
        });
    } else {
        init();
        document.documentElement.classList.remove('tema-inicial-oscuro');
    }

    window.addEventListener('storage', function (e) {
        if (e.key === KEY) apply(e.newValue === 'dark', false, false);
    });
})();
