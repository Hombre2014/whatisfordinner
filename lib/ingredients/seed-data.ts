/**
 * The starter dictionary of common ingredients, in English and Bulgarian.
 * Each entry has a stable `key` and every spelling people write, singular and
 * plural spelled out (there is no stemming for Bulgarian). Names are lower
 * case. A spelling may belong to one ingredient only within its language.
 * The list is only a start: wrong or missing names are corrected later by the
 * users (rows with `source = 'user'`), and the seed never overwrites them.
 */

export interface SeedIngredient {
  key: string;
  en: readonly string[];
  bg: readonly string[];
}

const entry = (
  key: string,
  en: readonly string[],
  bg: readonly string[]
): SeedIngredient => ({ key, en, bg });

export const SEED_INGREDIENTS: readonly SeedIngredient[] = [
  // Vegetables
  entry(
    'onion',
    ['onion', 'onions', 'yellow onion', 'brown onion'],
    ['лук', 'кромид лук', 'глава лук', 'глави лук']
  ),
  entry('red-onion', ['red onion', 'red onions'], ['червен лук']),
  entry(
    'spring-onion',
    [
      'spring onion',
      'spring onions',
      'green onion',
      'green onions',
      'scallion',
      'scallions',
    ],
    ['зелен лук', 'пресен лук']
  ),
  entry('shallot', ['shallot', 'shallots'], ['шалот', 'шалоти']),
  entry('leek', ['leek', 'leeks'], ['праз', 'праз лук']),
  entry(
    'garlic',
    ['garlic', 'garlic clove', 'garlic cloves', 'clove of garlic'],
    ['чесън', 'скилидка чесън', 'скилидки чесън']
  ),
  entry('potato', ['potato', 'potatoes'], ['картоф', 'картофи']),
  entry(
    'sweet-potato',
    ['sweet potato', 'sweet potatoes'],
    ['сладък картоф', 'сладки картофи']
  ),
  entry('carrot', ['carrot', 'carrots'], ['морков', 'моркови']),
  entry('tomato', ['tomato', 'tomatoes'], ['домат', 'домати']),
  entry(
    'cherry-tomato',
    ['cherry tomato', 'cherry tomatoes'],
    ['чери домат', 'чери домати', 'домати чери']
  ),
  entry(
    'sun-dried-tomato',
    [
      'sun dried tomato',
      'sun dried tomatoes',
      'sun-dried tomato',
      'sun-dried tomatoes',
    ],
    ['сушен домат', 'сушени домати']
  ),
  entry('cucumber', ['cucumber', 'cucumbers'], ['краставица', 'краставици']),
  entry(
    'bell-pepper',
    [
      'bell pepper',
      'bell peppers',
      'sweet pepper',
      'sweet peppers',
      'capsicum',
    ],
    ['чушка', 'чушки', 'сладка чушка', 'сладки чушки']
  ),
  entry(
    'red-pepper',
    ['red pepper', 'red peppers', 'red bell pepper', 'red bell peppers'],
    ['червена чушка', 'червени чушки']
  ),
  entry(
    'green-pepper',
    [
      'green pepper',
      'green peppers',
      'green bell pepper',
      'green bell peppers',
    ],
    ['зелена чушка', 'зелени чушки']
  ),
  entry(
    'chili-pepper',
    [
      'chili',
      'chilies',
      'chili pepper',
      'chili peppers',
      'chilli',
      'chillies',
      'hot pepper',
      'hot peppers',
    ],
    ['люта чушка', 'люти чушки', 'чили', 'лютиво чили']
  ),
  entry(
    'jalapeno',
    ['jalapeno', 'jalapenos', 'jalapeño', 'jalapeños'],
    ['халапено', 'халапеньо']
  ),
  entry(
    'roasted-pepper',
    [
      'roasted pepper',
      'roasted peppers',
      'roasted red pepper',
      'roasted red peppers',
    ],
    ['печена чушка', 'печени чушки']
  ),
  entry(
    'eggplant',
    ['eggplant', 'eggplants', 'aubergine', 'aubergines'],
    ['патладжан', 'патладжани']
  ),
  entry(
    'zucchini',
    ['zucchini', 'zucchinis', 'courgette', 'courgettes'],
    ['тиквичка', 'тиквички']
  ),
  entry('pumpkin', ['pumpkin', 'pumpkins', 'squash'], ['тиква', 'тикви']),
  entry(
    'butternut-squash',
    ['butternut squash', 'butternut'],
    ['мускатна тиква']
  ),
  entry(
    'cabbage',
    ['cabbage', 'cabbages', 'white cabbage'],
    ['зеле', 'бяло зеле']
  ),
  entry('red-cabbage', ['red cabbage'], ['червено зеле']),
  entry('sauerkraut', ['sauerkraut', 'pickled cabbage'], ['кисело зеле']),
  entry(
    'cauliflower',
    ['cauliflower', 'cauliflowers'],
    ['карфиол', 'карфиоли']
  ),
  entry('broccoli', ['broccoli'], ['броколи']),
  entry(
    'brussels-sprouts',
    ['brussels sprouts', 'brussels sprout'],
    ['брюкселско зеле']
  ),
  entry('spinach', ['spinach', 'baby spinach'], ['спанак']),
  entry(
    'lettuce',
    ['lettuce', 'lettuces', 'salad greens'],
    ['маруля', 'марули', 'салата', 'зелена салата']
  ),
  entry('arugula', ['arugula', 'rocket'], ['рукола']),
  entry('kale', ['kale'], ['къдраво зеле', 'кейл']),
  entry(
    'celery',
    [
      'celery',
      'celery stalk',
      'celery stalks',
      'celery stick',
      'celery sticks',
    ],
    ['целина', 'стрък целина', 'стръкове целина']
  ),
  entry('celeriac', ['celeriac', 'celery root'], ['коренова целина']),
  entry('beet', ['beet', 'beets', 'beetroot', 'beetroots'], ['цвекло']),
  entry('radish', ['radish', 'radishes'], ['репичка', 'репички']),
  entry('turnip', ['turnip', 'turnips'], ['ряпа', 'ряпи']),
  entry('parsnip', ['parsnip', 'parsnips'], ['пащърнак']),
  entry('fennel', ['fennel', 'fennel bulb'], ['резене']),
  entry('asparagus', ['asparagus'], ['аспержи', 'аспержа']),
  entry(
    'green-beans',
    ['green beans', 'green bean', 'string beans', 'french beans'],
    ['зелен фасул', 'зелен боб']
  ),
  entry(
    'peas',
    ['peas', 'pea', 'green peas', 'frozen peas'],
    ['грах', 'зелен грах']
  ),
  entry(
    'corn',
    ['corn', 'sweet corn', 'corn kernels'],
    ['царевица', 'сладка царевица']
  ),
  entry(
    'mushroom',
    ['mushroom', 'mushrooms', 'button mushrooms', 'champignons'],
    ['гъба', 'гъби', 'печурка', 'печурки', 'шампиньон', 'шампиньони']
  ),
  entry('okra', ['okra'], ['бамя']),
  entry('artichoke', ['artichoke', 'artichokes'], ['артишок', 'артишоки']),
  entry(
    'olive',
    ['olive', 'olives', 'black olives', 'green olives'],
    ['маслина', 'маслини']
  ),
  entry('avocado', ['avocado', 'avocados'], ['авокадо']),
  entry('ginger', ['ginger', 'fresh ginger', 'ginger root'], ['джинджифил']),
  entry('horseradish', ['horseradish'], ['хрян']),
  entry('capers', ['capers', 'caper'], ['каперси']),
  entry(
    'pickles',
    [
      'pickles',
      'pickle',
      'pickled cucumber',
      'pickled cucumbers',
      'gherkin',
      'gherkins',
    ],
    ['туршия', 'кисели краставички', 'корнишони', 'корнишон']
  ),
  // Fruit
  entry('lemon', ['lemon', 'lemons'], ['лимон', 'лимони']),
  entry('lime', ['lime', 'limes'], ['лайм', 'лаймове']),
  entry('orange', ['orange', 'oranges'], ['портокал', 'портокали']),
  entry(
    'grapefruit',
    ['grapefruit', 'grapefruits'],
    ['грейпфрут', 'грейпфрути']
  ),
  entry('apple', ['apple', 'apples'], ['ябълка', 'ябълки']),
  entry('pear', ['pear', 'pears'], ['круша', 'круши']),
  entry('banana', ['banana', 'bananas'], ['банан', 'банани']),
  entry('strawberry', ['strawberry', 'strawberries'], ['ягода', 'ягоди']),
  entry('raspberry', ['raspberry', 'raspberries'], ['малина', 'малини']),
  entry('blueberry', ['blueberry', 'blueberries'], ['боровинка', 'боровинки']),
  entry('blackberry', ['blackberry', 'blackberries'], ['къпина', 'къпини']),
  entry('cherry', ['cherry', 'cherries'], ['череша', 'череши']),
  entry('sour-cherry', ['sour cherry', 'sour cherries'], ['вишна', 'вишни']),
  entry('peach', ['peach', 'peaches'], ['праскова', 'праскови']),
  entry('apricot', ['apricot', 'apricots'], ['кайсия', 'кайсии']),
  entry('plum', ['plum', 'plums'], ['слива', 'сливи']),
  entry('grapes', ['grapes', 'grape'], ['грозде']),
  entry('watermelon', ['watermelon'], ['диня', 'дини']),
  entry('melon', ['melon', 'melons', 'cantaloupe'], ['пъпеш', 'пъпеши']),
  entry('pineapple', ['pineapple', 'pineapples'], ['ананас', 'ананаси']),
  entry('mango', ['mango', 'mangoes', 'mangos'], ['манго']),
  entry('kiwi', ['kiwi', 'kiwis', 'kiwi fruit'], ['киви']),
  entry('pomegranate', ['pomegranate', 'pomegranates'], ['нар', 'нарове']),
  entry('fig', ['fig', 'figs'], ['смокиня', 'смокини']),
  entry('date', ['date', 'dates'], ['фурма', 'фурми']),
  entry('raisins', ['raisins', 'raisin', 'sultanas'], ['стафиди', 'стафида']),
  entry(
    'dried-apricot',
    ['dried apricot', 'dried apricots'],
    ['сушена кайсия', 'сушени кайсии']
  ),
  entry(
    'prune',
    ['prune', 'prunes', 'dried plums'],
    ['сушена слива', 'сушени сливи']
  ),
  entry(
    'cranberry',
    ['cranberry', 'cranberries'],
    ['червена боровинка', 'червени боровинки']
  ),
  entry('coconut', ['coconut', 'coconuts'], ['кокос', 'кокосов орех']),
  // Meat and fish
  entry('chicken', ['chicken', 'whole chicken'], ['пиле', 'цяло пиле']),
  entry(
    'chicken-breast',
    ['chicken breast', 'chicken breasts'],
    ['пилешко филе', 'пилешки гърди']
  ),
  entry(
    'chicken-thigh',
    ['chicken thigh', 'chicken thighs'],
    ['пилешки бедра', 'пилешко бедро']
  ),
  entry(
    'chicken-drumstick',
    ['chicken drumstick', 'chicken drumsticks', 'drumsticks'],
    ['пилешки бутчета', 'пилешко бутче']
  ),
  entry(
    'chicken-wing',
    ['chicken wing', 'chicken wings'],
    ['пилешко крило', 'пилешки крилца']
  ),
  entry(
    'turkey',
    ['turkey', 'turkey breast'],
    ['пуйка', 'пуешко месо', 'пуешко филе']
  ),
  entry('duck', ['duck'], ['патица', 'патешко месо']),
  entry(
    'beef',
    ['beef', 'beef steak', 'stewing beef'],
    ['говеждо', 'говеждо месо']
  ),
  entry(
    'ground-beef',
    ['ground beef', 'minced beef', 'beef mince'],
    ['мляно говеждо']
  ),
  entry(
    'ground-meat',
    ['ground meat', 'minced meat', 'mince'],
    ['мляно месо', 'кайма']
  ),
  entry('veal', ['veal'], ['телешко', 'телешко месо']),
  entry(
    'pork',
    ['pork', 'pork chops', 'pork chop', 'pork shoulder'],
    ['свинско', 'свинско месо', 'свински пържоли', 'свинска пържола']
  ),
  entry('ground-pork', ['ground pork', 'minced pork'], ['мляно свинско']),
  entry(
    'lamb',
    ['lamb', 'lamb shoulder', 'lamb leg'],
    ['агнешко', 'агнешко месо']
  ),
  entry('bacon', ['bacon', 'bacon slices', 'bacon strips'], ['бекон']),
  entry('ham', ['ham'], ['шунка']),
  entry(
    'sausage',
    ['sausage', 'sausages'],
    ['колбас', 'колбаси', 'наденица', 'наденици']
  ),
  entry('chorizo', ['chorizo'], ['чоризо']),
  entry('salami', ['salami'], ['салам']),
  entry(
    'liver',
    ['liver', 'chicken liver', 'chicken livers'],
    ['черен дроб', 'пилешки дроб']
  ),
  entry(
    'fish',
    ['fish', 'fish fillet', 'fish fillets', 'white fish'],
    ['риба', 'рибно филе']
  ),
  entry(
    'salmon',
    ['salmon', 'salmon fillet', 'salmon fillets'],
    ['сьомга', 'филе от сьомга']
  ),
  entry('tuna', ['tuna', 'canned tuna'], ['риба тон', 'тон']),
  entry('cod', ['cod'], ['треска']),
  entry('trout', ['trout'], ['пъстърва', 'пъстърви']),
  entry('mackerel', ['mackerel'], ['скумрия', 'скумрии']),
  entry('sardines', ['sardines', 'sardine'], ['сардини', 'сардина']),
  entry(
    'anchovies',
    ['anchovies', 'anchovy', 'anchovy fillets'],
    ['аншоа', 'аншоа филе']
  ),
  entry(
    'shrimp',
    ['shrimp', 'shrimps', 'prawn', 'prawns'],
    ['скариди', 'скарида']
  ),
  entry('mussels', ['mussels', 'mussel'], ['миди', 'мида']),
  entry('squid', ['squid', 'calamari'], ['калмари', 'калмар']),
  // Dairy and eggs
  entry('egg', ['egg', 'eggs'], ['яйце', 'яйца']),
  entry(
    'egg-yolk',
    ['egg yolk', 'egg yolks', 'yolk', 'yolks'],
    ['жълтък', 'жълтъци']
  ),
  entry(
    'egg-white',
    ['egg white', 'egg whites', 'white of egg'],
    ['белтък', 'белтъци']
  ),
  entry(
    'milk',
    ['milk', 'whole milk', 'full fat milk', 'skim milk'],
    ['мляко', 'прясно мляко']
  ),
  entry('buttermilk', ['buttermilk'], ['мътеница']),
  entry(
    'cream',
    ['cream', 'heavy cream', 'whipping cream', 'double cream', 'single cream'],
    ['сметана', 'течна сметана', 'сметана за готвене', 'сметана за разбиване']
  ),
  entry('sour-cream', ['sour cream', 'soured cream'], ['кисела сметана']),
  entry(
    'butter',
    ['butter', 'unsalted butter', 'salted butter'],
    ['масло', 'краве масло']
  ),
  entry(
    'yogurt',
    ['yogurt', 'yoghurt', 'plain yogurt', 'natural yogurt', 'greek yogurt'],
    ['кисело мляко', 'йогурт', 'гръцки йогурт']
  ),
  entry('cottage-cheese', ['cottage cheese'], ['извара', 'котидж сирене']),
  entry('cream-cheese', ['cream cheese'], ['крема сирене', 'сметанено сирене']),
  entry('cheese', ['cheese'], ['сирене']),
  entry(
    'feta',
    ['feta', 'feta cheese', 'white cheese', 'brined cheese'],
    ['бяло саламурено сирене', 'саламурено сирене', 'фета']
  ),
  entry(
    'kashkaval',
    ['kashkaval', 'yellow cheese'],
    ['кашкавал', 'жълто сирене']
  ),
  entry('mozzarella', ['mozzarella', 'mozzarella cheese'], ['моцарела']),
  entry(
    'parmesan',
    ['parmesan', 'parmesan cheese', 'parmigiano', 'parmigiano reggiano'],
    ['пармезан']
  ),
  entry('cheddar', ['cheddar', 'cheddar cheese'], ['чедър']),
  entry('ricotta', ['ricotta'], ['рикота']),
  entry('mascarpone', ['mascarpone'], ['маскарпоне']),
  entry(
    'goat-cheese',
    ['goat cheese', 'goats cheese', "goat's cheese"],
    ['козе сирене']
  ),
  entry(
    'blue-cheese',
    ['blue cheese', 'gorgonzola'],
    ['синьо сирене', 'горгонзола']
  ),
  entry(
    'condensed-milk',
    ['condensed milk', 'sweetened condensed milk'],
    ['кондензирано мляко', 'сгъстено мляко']
  ),
  entry(
    'milk-powder',
    ['milk powder', 'powdered milk'],
    ['сухо мляко', 'мляко на прах']
  ),
  entry('kefir', ['kefir'], ['кефир']),
  entry('ayran', ['ayran'], ['айрян']),
  entry('whipped-cream', ['whipped cream'], ['разбита сметана']),
  // Grains, pasta, baking
  entry(
    'flour',
    [
      'flour',
      'all purpose flour',
      'all-purpose flour',
      'plain flour',
      'wheat flour',
    ],
    ['брашно', 'пшеничено брашно']
  ),
  entry(
    'whole-wheat-flour',
    ['whole wheat flour', 'wholemeal flour', 'whole grain flour'],
    ['пълнозърнесто брашно']
  ),
  entry(
    'cornmeal',
    ['cornmeal', 'corn meal', 'polenta'],
    ['царевично брашно', 'качамак', 'полента']
  ),
  entry(
    'cornstarch',
    ['cornstarch', 'corn starch', 'cornflour'],
    ['нишесте', 'царевично нишесте']
  ),
  entry('potato-starch', ['potato starch'], ['картофено нишесте']),
  entry('baking-powder', ['baking powder'], ['бакпулвер', 'бейкинг пауър']),
  entry(
    'baking-soda',
    ['baking soda', 'bicarbonate of soda', 'bicarbonate'],
    ['сода бикарбонат', 'сода', 'сода за хляб']
  ),
  entry(
    'yeast',
    ['yeast', 'dry yeast', 'active dry yeast', 'instant yeast', 'fresh yeast'],
    ['мая', 'суха мая', 'прясна мая']
  ),
  entry(
    'sugar',
    ['sugar', 'white sugar', 'granulated sugar', 'caster sugar'],
    ['захар', 'бяла захар', 'кристална захар']
  ),
  entry('brown-sugar', ['brown sugar'], ['кафява захар']),
  entry(
    'powdered-sugar',
    [
      'powdered sugar',
      'icing sugar',
      'confectioners sugar',
      "confectioners' sugar",
    ],
    ['пудра захар']
  ),
  entry('vanilla-sugar', ['vanilla sugar'], ['ванилова захар', 'ванилия']),
  entry(
    'vanilla',
    [
      'vanilla',
      'vanilla extract',
      'vanilla essence',
      'vanilla bean',
      'vanilla beans',
    ],
    ['ванилов екстракт', 'ванилова есенция', 'ванилова шушулка']
  ),
  entry('honey', ['honey'], ['мед']),
  entry('maple-syrup', ['maple syrup'], ['кленов сироп', 'сироп от клен']),
  entry('molasses', ['molasses'], ['меласа']),
  entry(
    'cocoa',
    ['cocoa', 'cocoa powder', 'unsweetened cocoa'],
    ['какао', 'какао на прах']
  ),
  entry(
    'chocolate',
    [
      'chocolate',
      'dark chocolate',
      'milk chocolate',
      'chocolate chips',
      'baking chocolate',
    ],
    ['шоколад', 'черен шоколад', 'млечен шоколад']
  ),
  entry(
    'rice',
    ['rice', 'white rice', 'long grain rice', 'basmati rice', 'jasmine rice'],
    ['ориз', 'бял ориз', 'дългозърнест ориз', 'басмати']
  ),
  entry('brown-rice', ['brown rice'], ['кафяв ориз', 'пълнозърнест ориз']),
  entry(
    'risotto-rice',
    ['risotto rice', 'arborio rice', 'arborio'],
    ['ориз за ризото', 'арборио']
  ),
  entry(
    'pasta',
    [
      'pasta',
      'spaghetti',
      'penne',
      'fusilli',
      'macaroni',
      'noodles',
      'tagliatelle',
      'fettuccine',
    ],
    [
      'паста',
      'спагети',
      'макарони',
      'фиде',
      'пене',
      'фузили',
      'талиатели',
      'нудълс',
    ]
  ),
  entry(
    'lasagna-sheets',
    ['lasagna sheets', 'lasagne sheets', 'lasagna', 'lasagne'],
    ['лазаня', 'листа за лазаня']
  ),
  entry('couscous', ['couscous'], ['кускус']),
  entry('bulgur', ['bulgur', 'bulghur'], ['булгур']),
  entry('quinoa', ['quinoa'], ['киноа']),
  entry(
    'oats',
    ['oats', 'oat', 'rolled oats', 'oatmeal'],
    ['овесени ядки', 'овес', 'овесени люспи']
  ),
  entry('semolina', ['semolina'], ['грис']),
  entry(
    'breadcrumbs',
    ['breadcrumbs', 'bread crumbs', 'panko'],
    ['галета', 'панировка']
  ),
  entry(
    'bread',
    ['bread', 'white bread', 'sliced bread', 'toast'],
    ['хляб', 'бял хляб', 'тост']
  ),
  entry('tortilla', ['tortilla', 'tortillas', 'wraps'], ['тортила', 'тортили']),
  entry('puff-pastry', ['puff pastry', 'puff pastry sheets'], ['бутер тесто']),
  entry(
    'filo-pastry',
    ['filo pastry', 'filo', 'phyllo', 'phyllo dough', 'filo sheets'],
    ['кори за баница', 'кори', 'тънки кори']
  ),
  entry('pizza-dough', ['pizza dough'], ['тесто за пица']),
  entry('gelatin', ['gelatin', 'gelatine'], ['желатин']),
  entry('sprinkles', ['sprinkles'], ['захарна посипка', 'посипка']),
  entry('halva', ['halva', 'halvah'], ['халва']),
  // Legumes, nuts and seeds
  entry(
    'beans',
    [
      'beans',
      'white beans',
      'haricot beans',
      'navy beans',
      'dried beans',
      'cannellini beans',
    ],
    ['боб', 'бял боб', 'сух боб', 'канелини']
  ),
  entry(
    'kidney-beans',
    ['kidney beans', 'red kidney beans', 'kidney bean'],
    ['червен боб', 'червен фасул']
  ),
  entry(
    'black-beans',
    ['black beans', 'black bean'],
    ['черен боб', 'черен фасул']
  ),
  entry(
    'chickpeas',
    ['chickpeas', 'chickpea', 'garbanzo beans', 'garbanzo'],
    ['нахут']
  ),
  entry(
    'lentils',
    ['lentils', 'lentil', 'red lentils', 'green lentils', 'brown lentils'],
    ['леща', 'червена леща', 'зелена леща']
  ),
  entry('tofu', ['tofu'], ['тофу']),
  entry(
    'almonds',
    ['almonds', 'almond', 'ground almonds', 'almond flour'],
    ['бадеми', 'бадем', 'смлени бадеми', 'бадемово брашно']
  ),
  entry('walnuts', ['walnuts', 'walnut'], ['орехи', 'орех']),
  entry('hazelnuts', ['hazelnuts', 'hazelnut'], ['лешници', 'лешник']),
  entry('peanuts', ['peanuts', 'peanut'], ['фъстъци', 'фъстък']),
  entry('peanut-butter', ['peanut butter'], ['фъстъчено масло']),
  entry('cashews', ['cashews', 'cashew', 'cashew nuts'], ['кашу', 'кашу ядки']),
  entry('pistachios', ['pistachios', 'pistachio'], ['шамфъстък', 'шамфъстъци']),
  entry(
    'pine-nuts',
    ['pine nuts', 'pine nut', 'pine kernels'],
    ['кедрови ядки']
  ),
  entry(
    'sesame-seeds',
    ['sesame seeds', 'sesame seed', 'sesame'],
    ['сусам', 'сусамово семе']
  ),
  entry('tahini', ['tahini', 'tahina', 'sesame paste'], ['тахан', 'тахини']),
  entry(
    'sunflower-seeds',
    ['sunflower seeds', 'sunflower seed'],
    ['слънчогледови семки', 'слънчогледово семе']
  ),
  entry(
    'pumpkin-seeds',
    ['pumpkin seeds', 'pumpkin seed'],
    ['тиквени семки', 'тиквено семе']
  ),
  entry(
    'flax-seeds',
    ['flax seeds', 'flaxseed', 'flaxseeds', 'linseed'],
    ['ленено семе', 'ленени семена']
  ),
  entry('chia-seeds', ['chia seeds', 'chia'], ['чиа', 'семена чиа']),
  // Oils, vinegars, sauces, drinks
  entry(
    'olive-oil',
    ['olive oil', 'extra virgin olive oil', 'evoo'],
    ['зехтин', 'екстра върджин зехтин', 'маслиново масло']
  ),
  entry(
    'sunflower-oil',
    [
      'sunflower oil',
      'vegetable oil',
      'cooking oil',
      'canola oil',
      'rapeseed oil',
      'oil',
    ],
    ['олио', 'слънчогледово олио', 'растително масло']
  ),
  entry('coconut-oil', ['coconut oil'], ['кокосово масло']),
  entry('sesame-oil', ['sesame oil'], ['сусамово масло']),
  entry('lard', ['lard'], ['свинска мас', 'мас']),
  entry('margarine', ['margarine'], ['маргарин']),
  entry(
    'vinegar',
    [
      'vinegar',
      'white vinegar',
      'wine vinegar',
      'white wine vinegar',
      'red wine vinegar',
    ],
    ['оцет', 'винен оцет', 'бял оцет']
  ),
  entry(
    'apple-cider-vinegar',
    ['apple cider vinegar', 'cider vinegar'],
    ['ябълков оцет']
  ),
  entry(
    'balsamic-vinegar',
    ['balsamic vinegar', 'balsamic'],
    ['балсамов оцет', 'балсамико']
  ),
  entry('soy-sauce', ['soy sauce', 'soya sauce'], ['соев сос']),
  entry(
    'worcestershire',
    ['worcestershire sauce', 'worcestershire'],
    ['уорчестър', 'уорчестърски сос']
  ),
  entry(
    'hot-sauce',
    ['hot sauce', 'tabasco', 'chili sauce', 'sriracha'],
    ['люто сос', 'чили сос', 'табаско', 'сриръча']
  ),
  entry('ketchup', ['ketchup', 'catsup', 'tomato ketchup'], ['кетчуп']),
  entry(
    'mustard',
    ['mustard', 'dijon mustard', 'dijon'],
    ['горчица', 'дижонска горчица']
  ),
  entry('mayonnaise', ['mayonnaise', 'mayo'], ['майонеза']),
  entry(
    'tomato-paste',
    ['tomato paste', 'tomato puree', 'tomato purée'],
    ['доматено пюре', 'доматена паста', 'доматен концентрат']
  ),
  entry(
    'canned-tomatoes',
    [
      'canned tomatoes',
      'tinned tomatoes',
      'crushed tomatoes',
      'chopped tomatoes',
      'diced tomatoes',
      'peeled tomatoes',
      'passata',
    ],
    [
      'консервирани домати',
      'домати от консерва',
      'пелати',
      'доматен сос',
      'пасирани домати',
      'нарязани домати',
    ]
  ),
  entry(
    'stock',
    [
      'stock',
      'broth',
      'chicken stock',
      'chicken broth',
      'vegetable stock',
      'vegetable broth',
      'beef stock',
      'beef broth',
      'bouillon',
      'bouillon cube',
      'stock cube',
    ],
    [
      'бульон',
      'пилешки бульон',
      'зеленчуков бульон',
      'говежди бульон',
      'кубче бульон',
      'кубчета бульон',
    ]
  ),
  entry('coconut-milk', ['coconut milk'], ['кокосово мляко']),
  entry('pesto', ['pesto', 'basil pesto'], ['песто']),
  entry('lutenitsa', ['lutenitsa', 'lyutenitsa'], ['лютеница']),
  entry('ajvar', ['ajvar'], ['айвар']),
  entry(
    'jam',
    ['jam', 'jelly', 'preserves', 'marmalade'],
    ['сладко', 'мармалад', 'конфитюр', 'желе']
  ),
  entry(
    'olive-paste',
    ['olive paste', 'tapenade'],
    ['маслинена паста', 'тапенада']
  ),
  entry('hummus', ['hummus', 'houmous'], ['хумус']),
  entry('tzatziki', ['tzatziki'], ['цацики']),
  entry(
    'wine',
    [
      'wine',
      'white wine',
      'red wine',
      'dry white wine',
      'dry red wine',
      'cooking wine',
    ],
    ['вино', 'бяло вино', 'червено вино']
  ),
  entry('beer', ['beer', 'lager', 'ale'], ['бира']),
  entry('brandy', ['rakia', 'brandy', 'cognac'], ['ракия', 'коняк']),
  entry('rum', ['rum'], ['ром']),
  entry(
    'coffee',
    ['coffee', 'instant coffee', 'espresso'],
    ['кафе', 'разтворимо кафе', 'еспресо']
  ),
  entry(
    'tea',
    ['tea', 'tea bag', 'tea bags'],
    ['чай', 'пакетче чай', 'пакетчета чай']
  ),
  entry('lemon-juice', ['lemon juice'], ['лимонов сок', 'сок от лимон']),
  entry(
    'orange-juice',
    ['orange juice'],
    ['портокалов сок', 'сок от портокал']
  ),
  entry(
    'lemon-zest',
    ['lemon zest', 'lemon peel', 'lemon rind'],
    ['лимонова кора']
  ),
  entry(
    'orange-zest',
    ['orange zest', 'orange peel', 'orange rind'],
    ['портокалова кора']
  ),
  entry(
    'sparkling-water',
    ['sparkling water', 'soda water', 'club soda', 'mineral water'],
    ['газирана вода', 'минерална вода']
  ),
  entry(
    'water',
    [
      'water',
      'cold water',
      'warm water',
      'hot water',
      'boiling water',
      'lukewarm water',
    ],
    [
      'вода',
      'студена вода',
      'топла вода',
      'гореща вода',
      'вряла вода',
      'хладка вода',
    ]
  ),
  entry('ice', ['ice', 'ice cubes'], ['лед', 'кубчета лед']),
  entry(
    'cooking-spray',
    ['cooking spray', 'nonstick spray'],
    ['спрей за готвене']
  ),
  // Herbs and spices
  entry(
    'salt',
    ['salt', 'sea salt', 'kosher salt', 'table salt'],
    ['сол', 'морска сол', 'готварска сол']
  ),
  entry(
    'black-pepper',
    [
      'black pepper',
      'ground black pepper',
      'pepper',
      'peppercorns',
      'peppercorn',
      'ground pepper',
    ],
    ['черен пипер', 'пипер', 'смлян черен пипер', 'зърна черен пипер']
  ),
  entry('white-pepper', ['white pepper'], ['бял пипер']),
  entry(
    'paprika',
    ['paprika', 'sweet paprika', 'smoked paprika'],
    ['червен пипер', 'сладък червен пипер']
  ),
  entry(
    'cayenne',
    [
      'cayenne',
      'cayenne pepper',
      'chili powder',
      'chilli powder',
      'chili flakes',
      'chilli flakes',
      'red pepper flakes',
      'crushed red pepper',
      'hot paprika',
    ],
    ['лют червен пипер', 'чили на прах', 'чили на люспи', 'кайен']
  ),
  entry(
    'cumin',
    ['cumin', 'ground cumin', 'cumin seeds'],
    ['кимион', 'смлян кимион']
  ),
  entry(
    'coriander-seed',
    [
      'coriander seeds',
      'coriander seed',
      'ground coriander',
      'coriander powder',
    ],
    ['семена от кориандър', 'смлян кориандър']
  ),
  entry('turmeric', ['turmeric', 'ground turmeric'], ['куркума']),
  entry(
    'curry-powder',
    ['curry powder', 'curry', 'curry paste'],
    ['къри', 'къри на прах']
  ),
  entry(
    'cinnamon',
    ['cinnamon', 'ground cinnamon', 'cinnamon stick', 'cinnamon sticks'],
    ['канела', 'смлена канела', 'пръчица канела', 'пръчки канела']
  ),
  entry(
    'nutmeg',
    ['nutmeg', 'ground nutmeg'],
    ['индийско орехче', 'мускатов орех']
  ),
  entry('cloves', ['cloves', 'ground cloves'], ['карамфил', 'карамфили']),
  entry('cardamom', ['cardamom', 'cardamom pods'], ['кардамон']),
  entry('allspice', ['allspice', 'pimento'], ['бахар']),
  entry('star-anise', ['star anise'], ['звезден анасон']),
  entry('anise', ['anise', 'aniseed'], ['анасон']),
  entry('saffron', ['saffron'], ['шафран']),
  entry(
    'mustard-seed',
    ['mustard seeds', 'mustard seed'],
    ['семена от горчица', 'горчично семе']
  ),
  entry(
    'bay-leaf',
    ['bay leaf', 'bay leaves', 'laurel'],
    ['дафинов лист', 'дафинови листа', 'дафина']
  ),
  entry(
    'parsley',
    ['parsley', 'fresh parsley', 'flat leaf parsley', 'flat-leaf parsley'],
    ['магданоз', 'пресен магданоз']
  ),
  entry('dill', ['dill', 'fresh dill'], ['копър', 'пресен копър']),
  entry(
    'basil',
    ['basil', 'fresh basil', 'dried basil'],
    ['босилек', 'пресен босилек']
  ),
  entry(
    'mint',
    ['mint', 'fresh mint', 'dried mint'],
    ['мента', 'прясна мента', 'джоджен', 'сушена мента']
  ),
  entry('oregano', ['oregano', 'dried oregano'], ['риган', 'сух риган']),
  entry(
    'thyme',
    ['thyme', 'fresh thyme', 'dried thyme'],
    ['мащерка', 'прясна мащерка', 'сушена мащерка']
  ),
  entry('rosemary', ['rosemary', 'fresh rosemary'], ['розмарин']),
  entry('sage', ['sage'], ['градински чай', 'салвия']),
  entry('savory', ['savory', 'summer savory'], ['чубрица']),
  entry(
    'coriander',
    ['cilantro', 'coriander', 'fresh coriander', 'coriander leaves'],
    ['кориандър', 'пресен кориандър']
  ),
  entry('chives', ['chives', 'chive'], ['див лук', 'шнитлок']),
  entry('tarragon', ['tarragon'], ['тарагон', 'естрагон']),
  entry('marjoram', ['marjoram'], ['майорана']),
  entry('lovage', ['lovage'], ['девесил']),
  entry('sumac', ['sumac'], ['сумак']),
  entry(
    'garlic-powder',
    ['garlic powder', 'granulated garlic'],
    ['чесън на прах', 'сух чесън']
  ),
  entry('onion-powder', ['onion powder'], ['лук на прах']),
  entry(
    'vegeta',
    ['vegeta', 'seasoning', 'all purpose seasoning'],
    ['вегета', 'подправка', 'подправки', 'универсална подправка']
  ),
  entry(
    'italian-seasoning',
    ['italian seasoning', 'mixed herbs', 'herbes de provence'],
    ['италиански подправки', 'смес от билки']
  ),
];
