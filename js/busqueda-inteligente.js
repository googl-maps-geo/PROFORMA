/* ============================================================
   UP CONS · Cerebro de búsqueda inteligente del proformador
   - Sin APIs externas: todo corre en el navegador (sirve igual
     escribiendo o dictando con el micrófono del teclado).
   - Cada palabra de la consulta debe coincidir con el INICIO de
     alguna palabra del producto (o de un sinónimo suyo).
   - Ignora mayúsculas, acentos y puntuación; normaliza medidas
     (50x50 = 50 x 50 = 50 por 50) y decimales (6,14 = 6.14).
   - Sinónimos/abreviaturas de ferretería en ambos sentidos.
   - Tolera errores de dictado/tipeo (distancia de edición).
   - Orden: frase exacta > todas las palabras por prefijo > aproximadas.
   ============================================================ */
(function (global) {
    'use strict';

    var LETRA_SUCURSAL_FINAL = /\s*\((E|M)\)\s*$/;

    // Palabras vacías que se ignoran en la consulta dictada/escrita
    var PALABRAS_VACIAS = { de: 1, del: 1, la: 1, el: 1, los: 1, las: 1, un: 1, una: 1, unos: 1, unas: 1, para: 1, con: 1, y: 1, en: 1, al: 1, a: 1, por: 1, quiero: 1, necesito: 1, dame: 1, precio: 1, precios: 1, cuanto: 1, cuesta: 1, vale: 1, hay: 1, tiene: 1, tienen: 1, me: 1 };

    // Sinónimos y abreviaturas de ferretería (grupos; funcionan en ambos sentidos)
    var GRUPOS_SINONIMOS = [
        ['tubo', 'tub', 'tubos'],
        ['cuadrado', 'cuadrada', 'cua', 'cuad'],
        ['rectangular', 'rec', 'rect'],
        ['redondo', 'redonda', 'red'],
        ['negro', 'negra', 'neg'],
        ['galvanizado', 'galvanizada', 'galv', 'gal'],
        ['estructural', 'estru', 'estruct'],
        ['mecanico', 'mecanica', 'mec'],
        ['teja', 'tejas'],
        ['espanola', 'espanol'],
        ['plancha', 'planchas', 'hoja', 'hojas', 'lamina', 'laminas'],
        ['techo', 'techos', 'cubierta', 'cubiertas'],
        ['policarbonato', 'poli', 'policarbonatos'],
        ['zinc', 'zing', 'sin'],
        ['metro', 'metros', 'mts', 'mt', 'm'],
        ['milimetro', 'milimetros', 'mm'],
        ['centimetro', 'centimetros', 'cm'],
        ['pulgada', 'pulgadas', 'pulg'],
        ['litro', 'litros', 'lts', 'lt'],
        ['galon', 'galones', 'gln'],
        ['unidad', 'unidades', 'und', 'unid'],
        ['anticorrosivo', 'anticor', 'antic'],
        ['pintura', 'pint'],
        ['angulo', 'angulos', 'ang'],
        ['izquierda', 'izquierdo', 'izq'],
        ['derecha', 'derecho', 'der'],
        ['aluminio', 'alum'],
        ['acero', 'steel', 'stell'],
        ['novalosa', 'nova losa', 'novalosas', 'losa colaborante'],
        ['cumbrero', 'cumbreros', 'cumbrera', 'cumbreras', 'caballete'],
        ['trapezoidal', 'trapezoide'],
        ['transparente', 'trasparente'],
        ['blanco', 'blanca', 'bl'],
        ['naranja'],
        ['tornillo', 'tornillos', 'torn'],
        ['autoperforante', 'autoperforantes', 'autoperf'],
        ['canal', 'canales'],
        ['bajante', 'bajantes'],
        ['correa', 'correas'],
        ['silicon', 'silicona'],
        ['thinner', 'thiñer', 'tiner', 'diluyente'],
        ['cemento', 'cem']
    ];

    // Frases (varias palabras) que equivalen a una medida/palabra
    var FRASES_SINONIMAS = [
        [/\bmedia\s+pulgadas?\b/g, ' 1/2 '],
        [/\bmedio\s+pulgadas?\b/g, ' 1/2 '],
        [/\bun\s+cuarto\s+(de\s+)?pulgadas?\b/g, ' 1/4 '],
        [/\btres\s+cuartos\s+(de\s+)?pulgadas?\b/g, ' 3/4 '],
        [/\bnova\s+losa\b/g, ' novalosa ']
    ];

    function quitarAcentos(texto) {
        return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    function normalizarTextoBusqueda(texto) {
        var t = quitarAcentos(texto).toLowerCase();
        t = t.replace(/[“”″´`’‘]/g, '"').replace(/[×✕✖]/g, ' x ');
        // decimales: coma o punto entre dígitos = lo mismo
        t = t.replace(/(\d),(\d)/g, '$1.$2');
        // medidas: 50x50, 50 x 50, 50 por 50 -> 50 x 50
        for (var i = 0; i < 3; i++) {
            t = t.replace(/(\d(?:\.\d+)?(?:mm|cm|m)?)\s*(?:x|por)\s*(?=\d)/g, '$1 x ');
        }
        FRASES_SINONIMAS.forEach(function (par) { t = t.replace(par[0], par[1]); });
        return t;
    }

    // Divide en palabras: números (con decimales o fracciones), letras y fracciones mixtas (1.1/2)
    function tokenizarBusqueda(textoNormalizado) {
        var tokens = [];
        var re = /\d+\.\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[a-z]+/g;
        var m;
        while ((m = re.exec(textoNormalizado)) !== null) { if (m[0] !== 'x') tokens.push(m[0]); }
        return tokens;
    }

    function singularizar(palabra) {
        if (/\d/.test(palabra) || palabra.length < 4) return palabra;
        if (/[aeiou]s$/.test(palabra)) return palabra.slice(0, -1);
        if (/[^aeiou]es$/.test(palabra) && palabra.length >= 5) return palabra.slice(0, -2);
        return palabra;
    }

    // Índice de sinónimos: palabra -> conjunto de palabras equivalentes
    var INDICE_SINONIMOS = {};
    GRUPOS_SINONIMOS.forEach(function (grupo) {
        var norm = grupo.map(function (g) { return quitarAcentos(g).toLowerCase(); });
        norm.forEach(function (g) {
            if (!INDICE_SINONIMOS[g]) INDICE_SINONIMOS[g] = {};
            norm.forEach(function (otro) { INDICE_SINONIMOS[g][otro] = 1; });
        });
    });

    function variantesDePalabra(palabra) {
        var set = {};
        set[palabra] = 1;
        var sing = singularizar(palabra);
        set[sing] = 1;
        [palabra, sing].forEach(function (p) {
            var s = INDICE_SINONIMOS[p];
            if (s) Object.keys(s).forEach(function (k) { set[k] = 1; set[singularizar(k)] = 1; });
        });
        return Object.keys(set);
    }

    function distanciaEdicion(a, b, maximo) {
        if (a === b) return 0;
        var la = a.length, lb = b.length;
        if (Math.abs(la - lb) > maximo) return maximo + 1;
        var prev = [], cur = [], i, j;
        for (j = 0; j <= lb; j++) prev[j] = j;
        for (i = 1; i <= la; i++) {
            cur[0] = i;
            var minimoFila = cur[0];
            for (j = 1; j <= lb; j++) {
                var costo = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
                cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + costo);
                // transposición (errores típicos de tipeo: "galvnaizado")
                if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
                    cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
                }
                if (cur[j] < minimoFila) minimoFila = cur[j];
            }
            if (minimoFila > maximo) return maximo + 1;
            prev2 = prev;
            prev = cur;
            cur = [];
        }
        return prev[lb];
    }
    var prev2 = [];

    function toleranciaPara(palabra) {
        var l = palabra.length;
        if (l >= 8) return 2;
        if (l >= 4) return 1;
        return 0;
    }

    // Compara una variante de la consulta con una palabra del producto.
    // Devuelve: 3 = palabra igual, 2 = prefijo, 0 = nada
    function coincidenciaPrefijo(variante, palabraProducto) {
        if (!variante || !palabraProducto) return 0;
        if (palabraProducto === variante) return 3;
        if (palabraProducto.indexOf(variante) === 0) return 2;
        return 0;
    }

    function foneticaSimple(p) {
        return p.replace(/ll/g, 'y').replace(/h/g, '').replace(/ce|ci/g, 'se').replace(/z/g, 's').replace(/qu/g, 'k').replace(/c(?=[aou])/g, 'k').replace(/b/g, 'v').replace(/w/g, 'v');
    }
    function coincidenciaDifusa(variante, palabraProducto) {
        var tol = toleranciaPara(variante);
        var fv = foneticaSimple(variante), fp = foneticaSimple(palabraProducto);
        if (fv !== variante || fp !== palabraProducto) {
            var r0 = coincidenciaDifusaBase(fv, fp, tol);
            var r1 = coincidenciaDifusaBase(variante, palabraProducto, tol);
            return Math.max(r0, r1);
        }
        return coincidenciaDifusaBase(variante, palabraProducto, tol);
    }
    function coincidenciaDifusaBase(variante, palabraProducto, tol) {
        if (!tol) return 0;
        if (/\d/.test(variante) || /\d/.test(palabraProducto)) return 0;
        var mejor = tol + 1;
        // palabra completa
        mejor = Math.min(mejor, distanciaEdicion(variante, palabraProducto, tol));
        // prefijo de la palabra del producto (dictado parcial con error)
        for (var d = -1; d <= 1; d++) {
            var largo = variante.length + d;
            if (largo >= 3 && largo < palabraProducto.length) {
                mejor = Math.min(mejor, distanciaEdicion(variante, palabraProducto.slice(0, largo), tol));
            }
        }
        if (mejor > tol) return 0;
        return mejor === 1 ? 1.5 : 1;
    }

    function separarSucursalDeOpcion(textoOpcion) {
        var texto = String(textoOpcion || '').trim();
        var m = texto.match(LETRA_SUCURSAL_FINAL);
        var sucursal = m ? m[1].toUpperCase() : '';
        if (m) texto = texto.slice(0, m.index).trim();
        var idx = texto.lastIndexOf(' - $');
        var nombre = idx >= 0 ? texto.slice(0, idx).trim() : texto;
        var precioTexto = idx >= 0 ? texto.slice(idx + 4).trim() : '';
        return { nombre: nombre, precioTexto: precioTexto, sucursal: sucursal };
    }

    function prepararProductoBusqueda(textoOpcion, indiceOriginal) {
        var partes = separarSucursalDeOpcion(textoOpcion);
        var norm = normalizarTextoBusqueda(partes.nombre);
        var palabras = tokenizarBusqueda(norm);
        return {
            texto: textoOpcion,
            nombre: partes.nombre,
            precioTexto: partes.precioTexto,
            sucursal: partes.sucursal,
            norm: (' ' + palabras.join(' ') + ' '),
            palabras: palabras,
            indiceOriginal: indiceOriginal || 0
        };
    }

    function prepararConsulta(textoConsulta) {
        var norm = normalizarTextoBusqueda(textoConsulta);
        var tokens = tokenizarBusqueda(norm);
        var utiles = tokens.filter(function (t) { return !PALABRAS_VACIAS[t]; });
        if (!utiles.length) utiles = tokens; // si solo dictó palabras vacías, usarlas igual
        var palabras = utiles.map(function (t) {
            return { texto: t, variantes: variantesDePalabra(t), esNumero: /\d/.test(t) };
        });
        return { original: textoConsulta, palabras: palabras, frase: ' ' + utiles.join(' ') + ' ' };
    }

    // Evalúa un producto contra la consulta.
    // nivel 3: frase exacta; nivel 2: todas las palabras por prefijo/sinónimo; nivel 1: aproximada; 0: no coincide
    function evaluarProducto(consulta, producto) {
        if (!consulta.palabras.length) return null;
        var totalPrefijo = 0, totalDifuso = 0, huboDifuso = false, posicionMin = Infinity;
        for (var i = 0; i < consulta.palabras.length; i++) {
            var q = consulta.palabras[i];
            var mejorPrefijo = 0, mejorDifuso = 0, posPref = Infinity, posDif = Infinity;
            for (var j = 0; j < producto.palabras.length; j++) {
                var p = producto.palabras[j];
                for (var k = 0; k < q.variantes.length; k++) {
                    var v = q.variantes[k];
                    var c = coincidenciaPrefijo(v, p);
                    // sinónimos cortos (m, gal, red...) solo valen como palabra completa, no como prefijo
                    if (c === 2 && v !== q.texto && v.length <= 3) c = 0;
                    if (c > mejorPrefijo) { mejorPrefijo = c; posPref = j; }
                    else if (c && c === mejorPrefijo && j < posPref) posPref = j;
                }
                if (mejorPrefijo < 3 && !q.esNumero) {
                    for (var k2 = 0; k2 < q.variantes.length; k2++) {
                        var d = coincidenciaDifusa(q.variantes[k2], p);
                        if (d > mejorDifuso) { mejorDifuso = d; posDif = j; }
                    }
                }
            }
            if (mejorPrefijo) {
                totalPrefijo += mejorPrefijo;
                posicionMin = Math.min(posicionMin, posPref);
            } else if (mejorDifuso) {
                huboDifuso = true;
                totalDifuso += mejorDifuso;
                posicionMin = Math.min(posicionMin, posDif);
            } else {
                return null;
            }
        }
        var fraseExacta = producto.norm.indexOf(consulta.frase) !== -1;
        var nivel = huboDifuso ? 1 : (fraseExacta ? 3 : 2);
        return {
            nivel: nivel,
            puntaje: totalPrefijo + totalDifuso,
            posicion: isFinite(posicionMin) ? posicionMin : 99
        };
    }

    /**
     * Busca en la lista de textos de opciones ("NOMBRE - $PRECIO (E)").
     * Devuelve { resultados: [{texto, nivel, sucursal, ...}], sugerencia: bool, consulta }
     * sugerencia = true cuando no hubo coincidencias exactas/por prefijo y se muestran aproximadas.
     */
    function buscarProductosInteligente(textoConsulta, listaTextosOpciones) {
        var consulta = prepararConsulta(textoConsulta);
        var exactos = [], aproximados = [];
        for (var i = 0; i < listaTextosOpciones.length; i++) {
            var prod = prepararProductoBusqueda(listaTextosOpciones[i], i);
            if (/^>>.*<</.test(prod.nombre)) continue; // títulos de categoría
            var ev = evaluarProducto(consulta, prod);
            if (!ev) continue;
            var item = {
                texto: prod.texto,
                nombre: prod.nombre,
                precioTexto: prod.precioTexto,
                sucursal: prod.sucursal,
                nivel: ev.nivel,
                puntaje: ev.puntaje,
                posicion: ev.posicion,
                indiceOriginal: i
            };
            if (ev.nivel === 1) aproximados.push(item); else exactos.push(item);
        }
        function ordenar(a, b) {
            if (b.nivel !== a.nivel) return b.nivel - a.nivel;
            if (b.puntaje !== a.puntaje) return b.puntaje - a.puntaje;
            if (a.posicion !== b.posicion) return a.posicion - b.posicion;
            return a.indiceOriginal - b.indiceOriginal;
        }
        exactos.sort(ordenar);
        aproximados.sort(ordenar);
        return {
            resultados: exactos.concat(aproximados),
            cantidadExactos: exactos.length,
            cantidadAproximados: aproximados.length,
            sugerencia: exactos.length === 0 && aproximados.length > 0,
            consulta: consulta
        };
    }

    // Nombre que se pone en la proforma: conserva la letra de sucursal al final
    function nombreConSucursal(textoOpcion) {
        var p = separarSucursalDeOpcion(textoOpcion);
        return p.nombre + (p.sucursal ? ' (' + p.sucursal + ')' : '');
    }

    global.BusquedaInteligenteUPCONS = {
        buscar: buscarProductosInteligente,
        separarSucursal: separarSucursalDeOpcion,
        nombreConSucursal: nombreConSucursal,
        normalizar: normalizarTextoBusqueda,
        tokenizar: function (t) { return tokenizarBusqueda(normalizarTextoBusqueda(t)); },
        distancia: distanciaEdicion
    };
})(typeof window !== 'undefined' ? window : globalThis);
