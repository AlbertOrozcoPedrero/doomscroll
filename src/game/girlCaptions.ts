/**
 * What each girl says on her posts: one caption per picture, matching it (index i = picture <girl>-<i+1>,
 * assets/posts/<category>/). Written from the scenes in scripts/post-art.ts and scripts/post-art-prompt.md.
 * A new girl's pictures need their captions here too (scripts/post-art-prompt.md checklist).
 */
export const GIRL_CAPTIONS: Record<string, string[]> = {
  // fitness
  freya: [
    // 1 gym mirror selfie, wink
    'mirror check before leg day. hi, you 😉',
    // 2 squat rack, smirking
    'squat rack is mine for the next hour, sorry not sorry',
    // 3 deadlift PR, fists raised
    'NEW DEADLIFT PR. somebody tell the bar who\'s boss',
    // 4 protein shake, sideways look
    'post-workout shake hits different when you earned it',
    // 5 bench between sets, towel
    'resting between sets. don\'t ask if i\'m done, i\'m not',
    // 6 kettlebell swing, neon gym
    'empty gym, green lights, kettlebell. perfect night',
    // 7 cable machine, laughing friend
    'gym bestie made this face mid-set and i lost it',
    // 8 battle ropes, fierce focus
    'battle ropes: 1, my arms: 0 #nopainnogain',
    // 9 locker-room hoodie selfie
    'hoodie on, legs gone, still cute ✌️',
    // 10 plyo box jump
    'box jumps are just flying with extra steps',
    // 11 meal prep, tasting from spoon
    'meal prep sunday. yes i taste-test everything',
    // 12 bicep flex progress pic
    'progress pic. the bicep grew. so did the ego',
    // 13 golden hour window, blowing a kiss
    'golden hour at the gym window. this kiss is for you',
  ],
  kaede: [
    // 1 basketball dunk attempt
    'i WILL dunk one day. today was not that day. rematch',
    // 2 beach volleyball spike
    'sand in my shoes, ball in their face. game point 🏐',
    // 3 tennis serve toss
    'ace incoming. hope you brought a second racket',
    // 4 free kick in a stadium
    'five defenders in the wall. cute. i\'m going top corner',
    // 5 badminton serve, wink
    'badminton is NOT a backyard sport. fight me',
    // 6 softball swing, ball leaving bat
    'that ball is still flying somewhere. home run baby',
    // 7 dodgeball chaos
    'dodged it. my teammate did not. no regrets',
    // 8 sprint start blocks from above
    'on your marks... you\'re already losing',
    // 9 team huddle pep talk
    'HANDS IN! we don\'t lose today, got it?!',
    // 10 arguing with the referee, rain
    'yellow card?? ref needs glasses. i was RIGHT',
    // 11 ice bath, furious
    'ice bath after we lost. i\'m not cold, i\'m angry',
    // 12 trophy lift selfie
    'CHAMPIONS!!! told you all season 🏆',
    // 13 locker-room mirror, 1v1 challenge
    'you. me. one on one. loser buys dinner',
  ],
  nia: [
    // 1 surfing a curling wave
    'trust me, this wave was smaller from the beach',
    // 2 trail running down a ridge
    'shortcut down the mountain. it\'s fine. probably',
    // 3 muddy mountain bike jump
    'mud in my teeth, zero regrets #sendit',
    // 4 kayak through rapids
    'the rapids said class 2. the rapids lied',
    // 5 skate bowl almost wipeout
    'my friend screamed before i did. that\'s love',
    // 6 floating in a mountain lake
    'freezing lake, best decision of the week',
    // 7 huge backpack, fork in the trail
    'left or right? trust me, i know the way',
    // 8 marathon in dinosaur costume
    'running a marathon as a dino. thanks for the water 🦖',
    // 9 cliff jump into a cove
    'counted to three. jumped on two',
    // 10 campfire, marshmallow on fire
    'marshmallow is now charcoal. still eating it',
    // 11 via ferrata selfie
    'clipped in, hanging out, don\'t tell my mom',
    // 12 snowboard spraying powder
    'powder day! sorry about your face, camera',
    // 13 collapsed after race, medal
    'finished. can\'t feel my legs. worth it',
  ],
  rin: [
    // 1 rooftop yoga at sunrise
    'the city wakes up. i was already here',
    // 2 aerial silks high above floor
    'up here it is very quiet',
    // 3 pilates reformer from above
    'reformer, arm series. breathe. repeat.',
    // 4 karate kata in a dojo
    'one punch. a thousand repetitions.',
    // 5 kendo strike
    'kendo practice. he did not see it coming.',
    // 6 bouldering wall, looking back
    'the wall is patient. so am i.',
    // 7 tai chi, old men copying badly
    'my tai chi class. they are trying their best.',
    // 8 ballet barre in the mirror
    'barre stretch. the mirror never lies.',
    // 9 handstand in empty gym
    'empty gym. straight line. silence.',
    // 10 meditating under waterfall
    'the waterfall is cold. i did not notice.',
    // 11 offering matcha on tatami
    'training is over. tea? 🍵',
    // 12 slackline balance
    'balance is just stillness that moves.',
    // 13 splits selfie on mat
    'full splits. you may clap now.',
  ],
  // pets
  hana: [
    // 1 Mochi asleep on her head, laptop
    'working from home with a mochi hat. can\'t move',
    // 2 Sumi pushing coffee off the table
    'sumi looked me in the eyes and did it anyway',
    // 3 both cats in one box
    'bought them a bed. they chose the box. obviously',
    // 4 brushing Mochi, fur cloud
    'brushed mochi once. made a second cat',
    // 5 laser pointer pounce
    'laser pointer time, my favorite cardio',
    // 6 Sumi on windowsill at sunset
    'sunset with sumi. she pretends she doesn\'t like me',
    // 7 Mochi stealing ham
    'mochi, that was MY sandwich',
    // 8 blanket fort, glowing eyes
    'blanket fort. two roommates. four glowing eyes',
    // 9 Sumi asleep across her neck
    'new scarf. it purrs. it bites if i move',
    // 10 Mochi furious in the sink
    'bath day. mochi will never forgive me 🛁',
    // 11 both cats in her lap
    'can\'t get up, cats are on me. that\'s the law',
    // 12 Sumi batting her phone mid-selfie
    'tried to take a selfie. sumi said no',
    // 13 cat birthday, tuna cake
    'happy birthday to my babies 🎂 tuna cake only',
  ],
  sol: [
    // 1 bite suit, Malinois leaping
    'protection day. she bites the sleeve, not me. usually',
    // 2 puppy's first paw
    'first paw ever! proud trainer moment',
    // 3 night walk, Taco refusing to move
    'taco has decided we are done walking. again',
    // 4 bite suit hero pose, German Shepherd
    'my good boy, sitting at attention. told you he\'d listen',
    // 5 morning puppy class sit
    'everyone sit! ...almost everyone',
    // 6 puppy chaos, stolen clicker
    'lost my shoelaces and my clicker to the puppy gang',
    // 7 Taco asleep belly-up on her lap
    'certified dog trainer. can\'t train my own corgi',
    // 8 Border Collie agility jump
    'agility day! this collie is faster than me',
    // 9 calming nervous Rottweiler
    'big scared boy. we\'re taking it slow 🧡',
    // 10 pack of five heeling on a street
    'five dogs, five loose leashes. wanna learn a trick?',
    // 11 Husky sit-stay, ball rolling past
    'ball rolled right by. he didn\'t move. legend',
    // 12 teaching viewer leash walking
    'your puppy pulls? hold the leash like this. i\'ll show you',
    // 13 carrying Taco home
    'taco refused to walk, so now i\'m his taxi',
  ],
  yara: [
    // 1 Churro in a dragon costume
    'behold sir churro, fearsome dragon of the hay pile',
    // 2 Mocha in a santa hat
    'mocha claus is coming to town 🎄',
    // 3 guinea pigs sharing one lettuce leaf
    'one lettuce leaf, two guinea pigs, zero sharing',
    // 4 rats peeking from hoodie pocket
    'pepper and ghost, my pocket passengers',
    // 5 Duchess dust bath
    'her majesty duchess is taking her dust bath. do not disturb',
    // 6 Pepper whispering in her ear
    'pepper just told me a secret and i can\'t stop laughing',
    // 7 garden picnic with every pet
    'picnic with the whole squad. nobody brought napkins',
    // 8 spinning with Mocha, Churro zoomies
    'mocha is spinning, churro is doing zoomies, i am happy',
    // 9 Ghost stealing her cookie
    '"this cookie is mine now," said ghost',
    // 10 Duchess in her lap
    'softest fur in the universe. duchess allows one pet',
    // 11 rats in her maze, stopwatch
    'maze trial #4. pepper beat his record!',
    // 12 guinea pigs screaming at the fridge
    'opened the fridge. the guinea pigs started screaming',
    // 13 all five asleep in a pile
    'all five asleep in one pile. shh 🧡',
  ],
  pip: [
    // 1 Mango and Kiwi cuddled on her shoulder
    'my shoulder is a love seat now',
    // 2 Mango tugging her braid
    'mango is trying to take my braid home',
    // 3 Kiwi asleep in cupped hands
    'kiwi fell asleep in my hands. never moving again',
    // 4 both birds nesting in her hair
    'is there something in my hair? i didn\'t notice',
    // 5 bath time splashing in a dish
    'bird bath! i\'m wetter than they are',
    // 6 Mango shredding homework
    'mango ate my homework. literally. confetti',
    // 7 Kiwi beak kiss on her nose
    'kiwi kisses! tiny beak, big love',
    // 8 sharing mango at breakfast
    'mango eating mango. the name was always right 🥭',
    // 9 Lima arrives, judged
    'meet lima! mango and kiwi are... thinking about it',
    // 10 birds on the teacup rim
    'tea for one, birds for two',
    // 11 Mango flying at the camera
    'MANGO COME BACK. mango will not come back',
    // 12 all three lined up on her arm
    'all three on one arm! we\'re a team now',
    // 13 asleep in her cardigan hood at sunset
    'sunset nap in my hood. i\'m whistling quietly',
  ],
  // food
  mei: [
    // 1 soup dumplings, one lifted
    'soup dumplings. 9/10. open up',
    // 2 hand-pulled noodles, filming
    'watching him pull noodles for ten minutes. no regrets',
    // 3 night market, skewers in each hand
    'six skewers, two hands, one night. normal',
    // 4 bubbling hotpot from above
    'hotpot at 2am. spice level: yes',
    // 5 ramen at a counter, sliced egg
    'that egg is perfect. 10/10. i\'m not crying',
    // 6 fried chicken in a pink cone
    'fried chicken cone. 8/10. crunch was loud',
    // 7 dim sum cart, can't say no
    'auntie said one more basket. i can\'t say no',
    // 8 mango sticky rice, coconut pour
    'mango sticky rice. 9/10. sweetest thing i\'ll ever eat',
    // 9 spicy noodle challenge
    'spicy challenge. mascara gone, face unbothered',
    // 10 bao bun held to camera
    'pork belly bao. take a bite, i dare you',
    // 11 bubble tea in the rain
    'pink boba in the rain. 7/10, the rain gets 10',
    // 12 ramen shop window reflection
    'outside the ramen shop again. it\'s a lifestyle',
    // 13 black sesame and dragon fruit soft-serve
    'black sesame x dragon fruit. 11/10. i melted 🍦',
  ],
  bianca: [
    // 1 wood-fired pizza out of the oven
    'out of the fire and straight into your heart. mamma mia',
    // 2 cracking eggs into the flour well
    'flour, eggs, my two hands. that\'s the whole recipe',
    // 3 twirling spaghetti toward you
    'open wide, i made too much again 😘',
    // 4 giant tiramisu, first spoonful
    'the first spoon of tiramisu is the best. it\'s yours',
    // 5 terrace at sunset, big dish for friends
    'nobody leaves this table hungry. nobody.',
    // 6 three scoops of gelato melting
    'raspberry, pistachio, strawberry. eat fast, it\'s melting!',
    // 7 piping ricotta into cannoli
    'filled to order, like nonna taught me',
    // 8 dimpling focaccia from above
    'poke, poke, olive oil, rosemary. repeat forever',
    // 9 singing into the wooden spoon
    'the sauce needs an aria. the neighbours disagree 🎶',
    // 10 sniffing basil at the market
    'smell this basil and tell me love isn\'t real',
    // 11 ragù cooking since dawn
    'ragù since 6am. patience is an ingredient',
    // 12 asleep after the feast
    'fed fourteen people. taking a tiny nap. don\'t wake me',
    // 13 pink lemon cake and two espressos
    'lemon cake, two espressos. one is for you 😉',
  ],
  lulu: [
    // 1 reaching for the top of a macaron tower
    'the top macaron is always the best one. i need it',
    // 2 strawberry shortcake, peeking from behind her camera
    'shortcake first, photo second. okay photo first',
    // 3 jiggly soufflé pancakes, syrup mid-pour
    'look at them jiggle!! 🥞 i\'m so happy',
    // 4 doughnut wall, looking back over her shoulder
    'a whole wall of doughnuts. help me pick one?',
    // 5 crêpe stall at a dusk street market
    'strawberry crêpe at sunset. best way to end a day',
    // 6 cotton candy selfie at the fair
    'cotton candy bigger than my head 🍭',
    // 7 raspberry tart from above
    'too pretty to eat. eating it anyway',
    // 8 giant sundae, holding out a spoon to share
    'it\'s way too big for one. here, open up 🍓',
    // 9 strawberry dipped in the chocolate fountain
    'chocolate fountain. i\'m not leaving',
    // 10 decorating cupcakes, frosting on her nose
    'is there frosting on my nose? …don\'t tell me',
    // 11 rainy café window, parfait
    'rainy day, warm café, strawberry parfait. perfect',
    // 12 parfait in focus, writing in her notebook
    'writing down every dessert i\'ve ever loved 📓',
    // 13 blowing out birthday candles
    'made a wish. it\'s about you 🎂',
  ],
  ama: [
    // 1 shaking a cocktail behind a pink-lit bar, sliders on the counter
    'shaken, not stirred. sliders on the house 😉',
    // 2 raspberry martini with a sugared rim, spiced nuts, a rose petal
    'one petal, one martini, one you. perfect',
    // 3 flaming an orange peel over an old fashioned, truffle fries
    'playing with fire again. fries make it fine 🔥',
    // 4 backless dress on a rooftop at dusk, pink spritz and olives
    'sunset, spritz, city lights. you coming up?',
    // 5 beach tiki bar at sunset, coconut drinks and coconut shrimp
    'tiki bar is open. shrimp first, then dancing 🥥',
    // 6 selfie with a frozen strawberry margarita, chips and guac
    'frozen marg and guac. don\'t judge, join me 🍓',
    // 7 tapas and two pink gin and tonics from above
    'two gins, one table, way too many tapas. one seat left',
    // 8 sliding a pink cocktail across the bar to you
    'this one\'s for you. on me 🍸',
    // 9 a cherry dropping into a pink sour
    'cherry on top. always',
    // 10 laughing in a booth with friends, pink shots, burgers and fries
    'one more round they said. it\'s never one more round',
    // 11 her reflection in the back-bar mirror, negroni and cheese board
    'negroni, cheese and a mirror. i see you looking 👀',
    // 12 pink paloma and pretzels on a sunny windowsill
    'afternoon paloma. salt on the rim and the pretzels',
    // 13 side profile with pink champagne and oysters at midnight
    'midnight, champagne, oysters. you know the rest 🥂',
  ],
  // travel
  lena: [
    // 1 Norwegian fjord, legs dangling
    'feet over the fjord. quiet morning',
    // 2 northern lights over red cabin
    'the sky danced all night. i stayed in the doorway',
    // 3 Icelandic waterfall, tiny at its foot
    'i feel very small here. that\'s good',
    // 4 Swiss train over stone viaduct
    'train over the alps. my face was on the glass',
    // 5 Dolomites sunrise, thermos
    'sunrise in the dolomites, hot chocolate in hand',
    // 6 turquoise glacier lake, canoe
    'the water really is this color. no filter',
    // 7 Patagonia, wind whipping braid
    'patagonia wind tried to steal my braid',
    // 8 blue glacier ice cave
    'inside the glacier. everything is blue and quiet',
    // 9 Scottish Highlands mist, stone bridge
    'misty highlands. said good morning to the hills',
    // 10 mountain hut window, cocoa, stars
    'hut night, cocoa, a thousand stars ✨',
    // 11 snowy summit selfie above clouds
    'summit! above the clouds. brought too much chocolate',
    // 12 Lofoten red fishing huts
    'red huts, blue water. lofoten is a dream',
    // 13 mirror lake reflecting the peak
    'the lake copies the mountain. and me',
  ],
  marisol: [
    // 1 diving off a Maldives bungalow deck
    'first in the water, as always 💙',
    // 2 Santorini infinity pool, blue domes
    'santorini view, but you\'re looking at me 😉',
    // 3 yacht bow off Capri
    'capri from the yacht. wish you were here, kind of',
    // 4 Copacabana shoreline with a coconut
    'copacabana walk. coconut in hand, heads turning',
    // 5 floating in a Mexican cenote
    'floating in a cenote. the light found me',
    // 6 jumping off a boat, Amalfi coast
    'amalfi coast cannonball. try to keep up',
    // 7 snorkelling with sea turtles
    'swam with turtles today. they liked me too',
    // 8 paddleboard, Bora Bora blue hour
    'blue hour in bora bora. paddle over here?',
    // 9 Seychelles granite boulders
    'seychelles rocks. i add a shell to my collection',
    // 10 paddling out to a Hawaiian wave
    'paddling out. watch me catch this one',
    // 11 long-tail boat in Thailand
    'thailand from the front of the boat. hi 😘',
    // 12 Singapore rooftop pool at night
    'rooftop pool, city lights, one wink just for you',
    // 13 beach bonfire, blue sarong dress
    'bonfire on the beach. come sit closer',
  ],
  juno: [
    // 1 New York rooftop at blue hour
    'found the best rooftop in nyc. not telling you where',
    // 2 Tokyo crossing at night, rain
    'shibuya in the rain. a thousand umbrellas, one shot',
    // 3 Eiffel Tower from a Paris balcony at dawn
    'paris at dawn from a secret balcony 🥐',
    // 4 red double-decker on a London bridge
    'waited 40 minutes for the bus to line up. worth it',
    // 5 Hong Kong skyline from the ferry
    'the hong kong skyline from the ferry. three rolls of film',
    // 6 Seoul palace gate, blue lanterns
    'seoul palace at night, lanterns everywhere',
    // 7 Dubai from a sky-high window
    'dubai from up here looks like a toy city',
    // 8 Venice gondola under a bridge
    'venice gondola shot. the gondolier posed for me',
    // 9 Sagrada Família towers
    'sagrada família. still not finished, still perfect',
    // 10 Istanbul ferry with seagulls
    'istanbul ferry. the seagulls wanted my simit',
    // 11 yellow Lisbon tram uphill
    'lisbon tram, blue tiles, sore legs. 30k steps',
    // 12 Prague bridge in morning fog
    'prague bridge at 6am, fog only. worth the alarm',
    // 13 Amsterdam canals by bike
    'amsterdam by bike. keep up, cutie ✌️',
  ],
  priya: [
    // 1 Petra's Treasury through the canyon
    'walked the siq and then... petra. i gasped out loud',
    // 2 Machu Picchu clouds, llama
    'machu picchu with my new llama friend',
    // 3 Taj Mahal reflected in its pool
    'the taj mahal, twice. sketch #1 of many',
    // 4 Giza pyramids at sunrise from a camel
    '4,500 years old and still the best view. pyramids!',
    // 5 Angkor Wat dawn, lotus pond
    'angkor wat at dawn. history class come to life',
    // 6 Great Wall over blue hills
    'the great wall keeps going and so do my legs',
    // 7 Cappadocia hot-air balloon basket
    'sketching cappadocia from a balloon. hands shaking',
    // 8 Chefchaouen blue streets, sketching on a step
    'got lost in chefchaouen on purpose. sketched every door',
    // 9 Grand Canyon at sunset
    'millions of years in one canyon. sunset did the rest',
    // 10 Uyuni salt flat mirror
    'walking on the sky in uyuni',
    // 11 Easter Island stone heads
    'the moai and i had a staring contest. they won',
    // 12 Kyoto red torii tunnel, looking back
    'a thousand torii gates. follow me? ⛩️',
    // 13 Milky Way over desert tent
    'desert night, milky way, guidebook closed',
  ],
};
