import type { TranslationMap } from './translationMaps.js';

/** Translations of the color editors' phrases. The editors' modules add them, rather
 *  than the heads, so that only apps that import these editors bundle them. */
export const colorTranslations: TranslationMap = {
    'Hue and saturation': { de: 'Farbton und Sättigung', es: 'Tono y saturación', fr: 'Teinte et saturation',
                            ja: '色相と彩度', ko: '색상과 채도', pt: 'Matiz e saturação', ru: 'Тон и насыщенность',
                            zh: '色相和饱和度' },
    'Hue': { de: 'Farbton', es: 'Tono', fr: 'Teinte', ja: '色相', ko: '색상', pt: 'Matiz', ru: 'Тон', zh: '色相' },
    'Saturation': { de: 'Sättigung', es: 'Saturación', fr: 'Saturation', ja: '彩度', ko: '채도', pt: 'Saturação',
                    ru: 'Насыщенность', zh: '饱和度' },
    'Lightness': { de: 'Helligkeit', es: 'Luminosidad', fr: 'Luminosité', ja: '明度', ko: '밝기', pt: 'Luminosidade',
                   ru: 'Светлота', zh: '亮度' },
    'Opacity': { de: 'Deckkraft', es: 'Opacidad', fr: 'Opacité', ja: '不透明度', ko: '불투명도', pt: 'Opacidade',
                 ru: 'Непрозрачность', zh: '不透明度' },
    'Color code': { de: 'Farbcode', es: 'Código de color', fr: 'Code couleur', ja: 'カラーコード', ko: '색상 코드',
                    pt: 'Código de cor', ru: 'Код цвета', zh: '颜色代码' },
    'Default color': { de: 'Standardfarbe', es: 'Color predeterminado', fr: 'Couleur par défaut', ja: '既定の色',
                       ko: '기본 색', pt: 'Cor padrão', ru: 'Цвет по умолчанию', zh: '默认颜色' },
    'Choose a color': { de: 'Farbe auswählen', es: 'Elegir un color', fr: 'Choisir une couleur', ja: '色を選択',
                        ko: '색 선택', pt: 'Escolher uma cor', ru: 'Выбрать цвет', zh: '选择颜色' },
    'Please enter a color like {example}': { de: 'Bitte geben Sie eine Farbe wie {example} ein',
                                             es: 'Introduzca un color como {example}',
                                             fr: 'Veuillez saisir une couleur comme {example}',
                                             ja: '{example} のように色を入力してください',
                                             ko: '{example}처럼 색을 입력하세요', pt: 'Insira uma cor como {example}',
                                             ru: 'Введите цвет в виде {example}', zh: '请输入颜色，例如 {example}' },
};
