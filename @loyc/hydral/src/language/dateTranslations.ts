import type { TranslationMap } from './translationMaps.js';

/** Translations of the date and time editors' phrases. The editors' modules add them, rather
 *  than the heads, so that only apps that import these editors bundle them. */
export const dateTranslations: TranslationMap = {
    'Please enter a date like {example}': { de: 'Bitte geben Sie ein Datum wie {example} ein',
                                            es: 'Introduzca una fecha como {example}',
                                            fr: 'Veuillez saisir une date comme {example}',
                                            ja: '{example} のように日付を入力してください',
                                            ko: '{example}처럼 날짜를 입력하세요', pt: 'Insira uma data como {example}',
                                            ru: 'Введите дату в виде {example}', zh: '请输入日期，例如 {example}' },
    'Please enter a time like {example}': { de: 'Bitte geben Sie eine Uhrzeit wie {example} ein',
                                            es: 'Introduzca una hora como {example}',
                                            fr: 'Veuillez saisir une heure comme {example}',
                                            ja: '{example} のように時刻を入力してください',
                                            ko: '{example}처럼 시간을 입력하세요', pt: 'Insira um horário como {example}',
                                            ru: 'Введите время в виде {example}', zh: '请输入时间，例如 {example}' },
    'Choose a date': { de: 'Datum auswählen', es: 'Elegir una fecha', fr: 'Choisir une date', ja: '日付を選択',
                       ko: '날짜 선택', pt: 'Escolher uma data', ru: 'Выбрать дату', zh: '选择日期' },
    'Choose a time': { de: 'Uhrzeit auswählen', es: 'Elegir una hora', fr: 'Choisir une heure', ja: '時刻を選択',
                       ko: '시간 선택', pt: 'Escolher um horário', ru: 'Выбрать время', zh: '选择时间' },
    'Previous month': { de: 'Vorheriger Monat', es: 'Mes anterior', fr: 'Mois précédent', ja: '前の月', ko: '이전 달',
                        pt: 'Mês anterior', ru: 'Предыдущий месяц', zh: '上个月' },
    'Next month': { de: 'Nächster Monat', es: 'Mes siguiente', fr: 'Mois suivant', ja: '次の月', ko: '다음 달',
                    pt: 'Próximo mês', ru: 'Следующий месяц', zh: '下个月' },
};
