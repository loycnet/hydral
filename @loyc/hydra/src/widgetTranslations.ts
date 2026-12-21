import type { TranslationMap } from './translationMaps.js';

/** Translations of the phrases that the widgets of @loyc/hydra and its heads show or announce,
 *  into German, Spanish, French, Japanese, Korean, Portuguese, Russian and Chinese (the phrases
 *  themselves are English). Use it with `makeTranslator(widgetTranslations)`, or merge
 *  your own changes into it with `mergeTranslationMaps`. */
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
    'Show password': { de: 'Passwort anzeigen', es: 'Mostrar contraseña', fr: 'Afficher le mot de passe',
                       ja: 'パスワードを表示', ko: '비밀번호 표시', pt: 'Mostrar senha', ru: 'Показать пароль',
                       zh: '显示密码' },
    'Hide password': { de: 'Passwort ausblenden', es: 'Ocultar contraseña', fr: 'Masquer le mot de passe',
                       ja: 'パスワードを非表示', ko: '비밀번호 숨기기', pt: 'Ocultar senha', ru: 'Скрыть пароль',
                       zh: '隐藏密码' },

    // The face of the terminal head's button that shows or hides a password
    'Show': { de: 'Anzeigen', es: 'Mostrar', fr: 'Afficher', ja: '表示', ko: '표시', pt: 'Mostrar', ru: 'Показать',
              zh: '显示' },
    'Hide': { de: 'Ausblenden', es: 'Ocultar', fr: 'Masquer', ja: '非表示', ko: '숨기기', pt: 'Ocultar', ru: 'Скрыть',
              zh: '隐藏' },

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
    'This is not a number': { de: 'Das ist keine Zahl', es: 'Esto no es un número', fr: 'Ce n’est pas un nombre',
                              ja: '数値ではありません', ko: '숫자가 아닙니다', pt: 'Isto não é um número',
                              ru: 'Это не число', zh: '这不是数字' },
    'Use "{decimal}" before decimals, and "{group}" only between groups of three digits': {
        de: 'Verwenden Sie „{decimal}“ als Dezimaltrennzeichen und „{group}“ nur zwischen Dreiergruppen von Ziffern',
        es: 'Use «{decimal}» como separador decimal y «{group}» solo entre grupos de tres dígitos',
        fr: 'Utilisez « {decimal} » comme séparateur décimal, et « {group} » uniquement entre des groupes de '
            + 'trois chiffres',
        ja: '小数点には「{decimal}」を使い、「{group}」は3桁ごとの区切りにのみ使ってください',
        ko: '소수점에는 "{decimal}" 기호를 사용하고, "{group}" 기호는 세 자리마다 구분할 때만 사용하세요',
        pt: 'Use "{decimal}" como separador decimal e "{group}" apenas entre grupos de três dígitos',
        ru: 'Используйте «{decimal}» как десятичный разделитель, а «{group}» — только между группами из трёх цифр',
        zh: '小数点请使用“{decimal}”，“{group}”只能用于每三位数字之间',
    },
};
