import type { TranslationMap } from './translationMaps.js';

/** Translations of the phrases that the widgets of Hydral's heads show or announce, into German, Spanish,
 *  French, Japanese, Korean, Portuguese, Russian and Chinese (the phrases themselves are English).
 *  Whole heads, such as `htmlHead`, add it with `addDefaultTranslations`; to change some of it, give
 *  `initUi` a translator that has your changes. The date, time and color editors add their own
 *  phrases when imported (`dateTranslations` and `colorTranslations`). */
export const widgetTranslations: TranslationMap = {
    // Buttons of MessageBox questions
    'OK': { de: 'OK', es: 'Aceptar', fr: 'OK', ja: 'OK', ko: '확인', pt: 'OK', ru: 'ОК', zh: '确定' },
    'Cancel': { de: 'Abbrechen', es: 'Cancelar', fr: 'Annuler', ja: 'キャンセル', ko: '취소', pt: 'Cancelar',
                ru: 'Отмена', zh: '取消' },
    'Yes': { de: 'Ja', es: 'Sí', fr: 'Oui', ja: 'はい', ko: '예', pt: 'Sim', ru: 'Да', zh: '是' },
    'No': { de: 'Nein', es: 'No', fr: 'Non', ja: 'いいえ', ko: '아니요', pt: 'Não', ru: 'Нет', zh: '否' },

    // Selects and other lists
    '(None)': { de: '(Keine)', es: '(Ninguno)', fr: '(Aucun)', ja: '（なし）', ko: '(없음)', pt: '(Nenhum)',
                ru: '(Не выбрано)', zh: '（无）' },
    'Search': { de: 'Suchen', es: 'Buscar', fr: 'Rechercher', ja: '検索', ko: '검색', pt: 'Pesquisar', ru: 'Поиск',
                zh: '搜索' },
    'No matches': { de: 'Keine Treffer', es: 'Sin coincidencias', fr: 'Aucun résultat',
                    ja: '一致する項目はありません', ko: '일치하는 항목 없음', pt: 'Nenhum resultado',
                    ru: 'Совпадений нет', zh: '无匹配项' },
    'Show suggestions': { de: 'Vorschläge anzeigen', es: 'Mostrar sugerencias', fr: 'Afficher les suggestions',
                          ja: '候補を表示', ko: '추천 항목 표시', pt: 'Mostrar sugestões', ru: 'Показать варианты',
                          zh: '显示建议' },

    // Screen-reader names of controls
    'More information': { de: 'Weitere Informationen', es: 'Más información', fr: 'Plus d’informations',
                          ja: '詳細情報', ko: '자세한 정보', pt: 'Mais informações', ru: 'Подробнее',
                          zh: '更多信息' },
    'Scroll horizontally': { de: 'Horizontal scrollen', es: 'Desplazar horizontalmente',
                             fr: 'Défiler horizontalement', ja: '水平方向にスクロール', ko: '가로로 스크롤',
                             pt: 'Rolar horizontalmente', ru: 'Горизонтальная прокрутка', zh: '水平滚动' },
    'Scroll vertically': { de: 'Vertikal scrollen', es: 'Desplazar verticalmente', fr: 'Défiler verticalement',
                           ja: '垂直方向にスクロール', ko: '세로로 스크롤', pt: 'Rolar verticalmente',
                           ru: 'Вертикальная прокрутка', zh: '垂直滚动' },
    'Close': { de: 'Schließen', es: 'Cerrar', fr: 'Fermer', ja: '閉じる', ko: '닫기', pt: 'Fechar', ru: 'Закрыть',
               zh: '关闭' },
    'Clear': { de: 'Leeren', es: 'Borrar', fr: 'Effacer', ja: 'クリア', ko: '지우기', pt: 'Limpar', ru: 'Очистить',
               zh: '清除' },
    'Show password': { de: 'Passwort anzeigen', es: 'Mostrar contraseña', fr: 'Afficher le mot de passe',
                       ja: 'パスワードを表示', ko: '비밀번호 표시', pt: 'Mostrar senha', ru: 'Показать пароль',
                       zh: '显示密码' },
    'Hide password': { de: 'Passwort ausblenden', es: 'Ocultar contraseña', fr: 'Masquer le mot de passe',
                       ja: 'パスワードを非表示', ko: '비밀번호 숨기기', pt: 'Ocultar senha', ru: 'Скрыть пароль',
                       zh: '隐藏密码' },

    // Errors of number editors (useNumberEditing and parseTypedNumber)
    'Please enter a number': { de: 'Bitte geben Sie eine Zahl ein', es: 'Introduzca un número',
                               fr: 'Veuillez saisir un nombre', ja: '数値を入力してください',
                               ko: '숫자를 입력하세요', pt: 'Insira um número', ru: 'Введите число',
                               zh: '请输入数字' },
    'Please enter a whole number': { de: 'Bitte geben Sie eine ganze Zahl ein', es: 'Introduzca un número entero',
                                     fr: 'Veuillez saisir un nombre entier', ja: '整数を入力してください',
                                     ko: '정수를 입력하세요', pt: 'Insira um número inteiro',
                                     ru: 'Введите целое число', zh: '请输入整数' },
    'The minimum is {min}': { de: 'Das Minimum ist {min}', es: 'El mínimo es {min}', fr: 'Le minimum est {min}',
                              ja: '最小値は{min}です', ko: '최솟값은 {min}입니다', pt: 'O mínimo é {min}',
                              ru: 'Минимум: {min}', zh: '最小值为{min}' },
    'The maximum is {max}': { de: 'Das Maximum ist {max}', es: 'El máximo es {max}', fr: 'Le maximum est {max}',
                              ja: '最大値は{max}です', ko: '최댓값은 {max}입니다', pt: 'O máximo é {max}',
                              ru: 'Максимум: {max}', zh: '最大值为{max}' },
    'Use "{decimal}" for decimals, and "{group}" for thousands': {
        de: 'Verwenden Sie „{decimal}“ für Dezimalstellen und „{group}“ für Tausender',
        es: 'Use «{decimal}» para decimales y «{group}» para miles',
        fr: 'Utilisez « {decimal} » pour les décimales et « {group} » pour les milliers',
        ja: '小数点には「{decimal}」、桁区切りには「{group}」を使ってください',
        ko: '소수점은 "{decimal}", 천 단위 구분은 "{group}"',
        pt: 'Use "{decimal}" para decimais e "{group}" para milhares',
        ru: '«{decimal}» отделяет дробную часть, «{group}» — тысячи',
        zh: '小数点用“{decimal}”，千位分隔用“{group}”',
    },
};
