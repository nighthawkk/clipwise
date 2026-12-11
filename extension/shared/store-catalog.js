/**
 * Curated offline-first catalog of popular merchants with official deal/program URLs
 * and evergreen official store programs (never fabricated promo codes).
 */

const makeProgram = (domain, idSuffix, title, description, badge, url, extra = {}) => ({
  id: `catalog:${domain}:${idSuffix}`,
  domain,
  type: 'deal',
  code: null,
  title,
  description,
  badge,
  url,
  source: 'official_program',
  conditions: extra.conditions || {},
  confidenceBase: extra.confidenceBase || 74
});

export const STORE_CATALOG = [
  {
    domain: 'amazon.com',
    name: 'Amazon',
    aliases: ['amazon', 'amzn', 'amazon prime'],
    category: 'Marketplace',
    dealsUrl: 'https://www.amazon.com/gp/goldbox',
    officialOffers: [
      makeProgram('amazon.com', 'coupons', 'Amazon Digital Coupons Hub', 'Clip manufacturer & store coupons directly on product pages and in the Coupons hub.', 'Coupons', 'https://www.amazon.com/coupons'),
      makeProgram('amazon.com', 'goldbox', "Today's Deals & Lightning Offers", 'Browse daily markdowns, Lightning Deals, and limited-time price drops.', 'Daily Deals', 'https://www.amazon.com/gp/goldbox'),
      makeProgram('amazon.com', 'student', 'Prime Young Adult (18–24) & Student Trial', 'Eligible students and young adults receive a 6-month trial and discounted Prime membership.', 'Student', 'https://www.amazon.com/amazonprime', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'amazon.co.uk',
    name: 'Amazon UK',
    aliases: ['amazon uk'],
    category: 'Marketplace',
    dealsUrl: 'https://www.amazon.co.uk/gp/goldbox',
    officialOffers: [
      makeProgram('amazon.co.uk', 'vouchers', 'Amazon UK Vouchers', 'Collectable on-page vouchers applied automatically at checkout.', 'Vouchers', 'https://www.amazon.co.uk/Vouchers'),
      makeProgram('amazon.co.uk', 'deals', "Amazon UK Today's Deals", 'Live UK daily offers and outlet discounts.', 'Daily Deals', 'https://www.amazon.co.uk/deals')
    ]
  },
  {
    domain: 'nike.com',
    name: 'Nike',
    aliases: ['nike'],
    category: 'Apparel & Footwear',
    dealsUrl: 'https://www.nike.com/w/sale-3yaep',
    officialOffers: [
      makeProgram('nike.com', 'student', '10% Off Student Discount', 'Verified college & university students receive 10% off eligible Nike.com orders via SheerID.', '10% Off', 'https://www.nike.com/help/a/student-discount', { conditions: { studentOnly: true } }),
      makeProgram('nike.com', 'military', '10% Off Military & First Responder Discount', 'Verified military members and first responders get 10% off eligible purchases.', '10% Off', 'https://www.nike.com/help/a/military-discount'),
      makeProgram('nike.com', 'member-ship', 'Free Standard Shipping for Nike Members', 'Free Nike Member account unlocks free standard shipping on orders $50+ and member-only drops.', 'Free Ship', 'https://www.nike.com/membership', { conditions: { minSpend: '$50' } })
    ]
  },
  {
    domain: 'nike.co.uk',
    name: 'Nike UK',
    aliases: ['nike uk'],
    category: 'Apparel & Footwear',
    dealsUrl: 'https://www.nike.com/gb/w/sale-3yaep',
    officialOffers: [
      makeProgram('nike.co.uk', 'student', '10% Off UNiDAYS Student Discount', 'Verified UK students save 10% on eligible full-price Nike UK items.', '10% Off', 'https://www.nike.com/gb/help/a/student-discount', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'adidas.com',
    name: 'Adidas',
    aliases: ['adidas'],
    category: 'Apparel & Footwear',
    dealsUrl: 'https://www.adidas.com/us/sale',
    officialOffers: [
      makeProgram('adidas.com', 'adiclub', 'adiClub Welcome Reward & Free Shipping', 'Join adiClub for free shipping on every order and points toward vouchers.', 'Free Ship', 'https://www.adidas.com/us/adiclub'),
      makeProgram('adidas.com', 'heroes', '30% Off Military, Medical, First Responders & Teachers', 'Verify via ID.me for up to 30% off online & in-store (15% at outlet stores).', '30% Off', 'https://www.adidas.com/us/discount-programs')
    ]
  },
  {
    domain: 'sephora.com',
    name: 'Sephora',
    aliases: ['sephora'],
    category: 'Beauty',
    dealsUrl: 'https://www.sephora.com/beauty/beauty-offers',
    officialOffers: [
      makeProgram('sephora.com', 'beauty-offers', 'Sephora Beauty Offers & Promo Hub', 'Official rotating promo codes for deluxe samples, gift-with-purchase, and Beauty Insider offers.', 'Offers Hub', 'https://www.sephora.com/beauty/beauty-offers'),
      makeProgram('sephora.com', 'insider', 'Beauty Insider Free Shipping & Birthday Gift', 'Free Beauty Insider membership includes free standard shipping with no minimum and an annual birthday gift.', 'Free Ship', 'https://www.sephora.com/profile/BeautyInsider')
    ]
  },
  {
    domain: 'ulta.com',
    name: 'Ulta Beauty',
    aliases: ['ulta', 'ulta beauty'],
    category: 'Beauty',
    dealsUrl: 'https://www.ulta.com/promotion/coupon',
    officialOffers: [
      makeProgram('ulta.com', 'coupons', 'Official Ulta Weekly Coupons', 'Weekly rotating $3.50 off $15, 20% off one qualifying item, and app-exclusive promos.', 'Coupons', 'https://www.ulta.com/promotion/coupon'),
      makeProgram('ulta.com', 'sale', 'Ulta Sale & Buy More Save More', 'Official markdowns, BOGO events, and Ulta Beauty Rewards point multipliers.', 'Sale', 'https://www.ulta.com/promotion/sale')
    ]
  },
  {
    domain: 'glossier.com',
    name: 'Glossier',
    aliases: ['glossier'],
    category: 'Beauty',
    dealsUrl: 'https://www.glossier.com/collections/sets',
    officialOffers: [
      makeProgram('glossier.com', 'sets', 'Curated Value Sets (Save up to 20%)', 'Official Glossier routine bundles priced below individual items.', 'Bundle', 'https://www.glossier.com/collections/sets'),
      makeProgram('glossier.com', 'shipping', 'Free Standard Shipping on Orders $40+', 'Qualify for free shipping automatically when your bag reaches $40.', 'Free Ship', 'https://www.glossier.com', { conditions: { minSpend: '$40' } })
    ]
  },
  {
    domain: 'target.com',
    name: 'Target',
    aliases: ['target', 'target circle'],
    category: 'Retail',
    dealsUrl: 'https://www.target.com/c/top-deals/-/N-4xw74',
    officialOffers: [
      makeProgram('target.com', 'circle', 'Target Circle Personalized Offers & Deals', 'Free Target Circle membership includes automatic deals, category promos, and Circle Bonus rewards.', 'Circle Deals', 'https://www.target.com/circle'),
      makeProgram('target.com', 'circle-card', '5% Off Every Order with Target Circle Card', 'Save an extra 5% at checkout plus free 2-day shipping on eligible items.', '5% Off', 'https://www.target.com/circlecard')
    ]
  },
  {
    domain: 'walmart.com',
    name: 'Walmart',
    aliases: ['walmart'],
    category: 'Retail',
    dealsUrl: 'https://www.walmart.com/shop/deals',
    officialOffers: [
      makeProgram('walmart.com', 'rollbacks', 'Walmart Rollbacks & Flash Deals', 'Live price drops and weekly online-only flash savings across electronics, home, and pantry.', 'Flash Deals', 'https://www.walmart.com/shop/deals'),
      makeProgram('walmart.com', 'shipping', 'Free Shipping on $35+ Orders', 'Orders $35 or more qualify for free shipping (no minimum with Walmart+).', 'Free Ship', 'https://www.walmart.com', { conditions: { minSpend: '$35' } })
    ]
  },
  {
    domain: 'bestbuy.com',
    name: 'Best Buy',
    aliases: ['best buy', 'bestbuy'],
    category: 'Electronics',
    dealsUrl: 'https://www.bestbuy.com/site/misc/deal-of-the-day/pcmcat248000050016.c',
    officialOffers: [
      makeProgram('bestbuy.com', 'dotd', 'Best Buy Deal of the Day', 'Limited-quantity daily electronics markdowns updated at midnight CT.', 'Daily Deal', 'https://www.bestbuy.com/site/misc/deal-of-the-day/pcmcat248000050016.c'),
      makeProgram('bestbuy.com', 'outlet', 'Best Buy Outlet & Open-Box Savings', 'Clearance, refurbished, and Geek Squad Certified Open-Box discounts.', 'Outlet', 'https://www.bestbuy.com/site/electronics/outlet-refurbished-clearance/pcmcat142300050026.c')
    ]
  },
  {
    domain: 'ebay.com',
    name: 'eBay',
    aliases: ['ebay'],
    category: 'Marketplace',
    dealsUrl: 'https://www.ebay.com/deals',
    officialOffers: [
      makeProgram('ebay.com', 'deals', 'eBay Daily Deals & Refurbished Coupons', 'Official eBay Deals and seasonal coupon promos on Certified Refurbished tech & home.', 'Deals Hub', 'https://www.ebay.com/deals')
    ]
  },
  {
    domain: 'etsy.com',
    name: 'Etsy',
    aliases: ['etsy'],
    category: 'Marketplace',
    dealsUrl: 'https://www.etsy.com/featured/deals',
    officialOffers: [
      makeProgram('etsy.com', 'sales', 'Etsy On-Sale Items & Free Shipping Filter', 'Filter independent shops offering 20%+ off sales and free shipping guarantees.', 'Shop Sales', 'https://www.etsy.com/featured/deals')
    ]
  },
  {
    domain: 'udemy.com',
    name: 'Udemy',
    aliases: ['udemy'],
    category: 'Education',
    dealsUrl: 'https://www.udemy.com/courses/free/',
    officialOffers: [
      makeProgram('udemy.com', 'new-learner', 'New Learner Flash Pricing', 'First-time Udemy accounts routinely unlock significant introductory course pricing.', 'New User', 'https://www.udemy.com', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'coursera.org',
    name: 'Coursera',
    aliases: ['coursera'],
    category: 'Education',
    dealsUrl: 'https://www.coursera.org/courseraplus',
    officialOffers: [
      makeProgram('coursera.org', 'trial', '7-Day Free Trial on Specializations & Coursera Plus', 'Preview full certificates and courses free for 7 days before billing begins.', 'Free Trial', 'https://www.coursera.org/courseraplus')
    ]
  },
  {
    domain: 'doordash.com',
    name: 'DoorDash',
    aliases: ['doordash', 'door dash'],
    category: 'Food Delivery',
    dealsUrl: 'https://www.doordash.com/offers',
    officialOffers: [
      makeProgram('doordash.com', 'dashpass', 'DashPass $0 Delivery Fee Trial', 'Eligible new members receive a 30-day DashPass trial with $0 delivery fees on qualifying orders.', 'Free Delivery', 'https://www.doordash.com/dashpass', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'ubereats.com',
    name: 'Uber Eats',
    aliases: ['ubereats', 'uber eats'],
    category: 'Food Delivery',
    dealsUrl: 'https://www.ubereats.com',
    officialOffers: [
      makeProgram('ubereats.com', 'uberone', 'Uber One $0 Delivery Fee & Member Offers', 'In-app Promotions tab surfaces BOGO local restaurant deals and Uber One member discounts.', 'Member Deals', 'https://www.ubereats.com')
    ]
  },
  {
    domain: 'grubhub.com',
    name: 'Grubhub',
    aliases: ['grubhub'],
    category: 'Food Delivery',
    dealsUrl: 'https://www.grubhub.com/perks',
    officialOffers: [
      makeProgram('grubhub.com', 'perks', 'Grubhub Perks & Local Restaurant Deals', 'Browse local restaurant discounts, free items, and Grubhub+ $0 delivery fee offers.', 'Perks', 'https://www.grubhub.com/perks')
    ]
  },
  {
    domain: 'instacart.com',
    name: 'Instacart',
    aliases: ['instacart'],
    category: 'Grocery',
    dealsUrl: 'https://www.instacart.com/store/deals',
    officialOffers: [
      makeProgram('instacart.com', 'trial', 'Instacart+ Trial & $0 Delivery on First Order', 'New customers often receive $0 delivery fee on initial grocery orders and a 14-day Instacart+ trial.', 'First Order', 'https://www.instacart.com', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'airbnb.com',
    name: 'Airbnb',
    aliases: ['airbnb'],
    category: 'Travel',
    dealsUrl: 'https://www.airbnb.com',
    officialOffers: [
      makeProgram('airbnb.com', 'weekly-monthly', 'Automatic Weekly & Monthly Stay Discounts', 'Many hosts offer 10%–30% automatic stay discounts when booking 7+ or 28+ nights.', 'Long Stay', 'https://www.airbnb.com')
    ]
  },
  {
    domain: 'booking.com',
    name: 'Booking.com',
    aliases: ['booking', 'booking.com'],
    category: 'Travel',
    dealsUrl: 'https://www.booking.com/dealspage.html',
    officialOffers: [
      makeProgram('booking.com', 'genius', 'Genius Loyalty 10%–20% Member Discounts', 'Free Booking.com Genius Level 1 starts with an automatic 10% off participating stays and car rentals.', '10%+ Off', 'https://www.booking.com/genius.html')
    ]
  },
  {
    domain: 'expedia.com',
    name: 'Expedia',
    aliases: ['expedia'],
    category: 'Travel',
    dealsUrl: 'https://www.expedia.com/deals',
    officialOffers: [
      makeProgram('expedia.com', 'onekey', 'One Key Member Prices (Save 10%+ on Hotels)', 'Free One Key account unlocks instant Member Prices plus OneKeyCash earned on eligible bookings.', '10%+ Off', 'https://www.expedia.com/one-key')
    ]
  },
  {
    domain: 'hotels.com',
    name: 'Hotels.com',
    aliases: ['hotels.com', 'hotels'],
    category: 'Travel',
    dealsUrl: 'https://www.hotels.com/hotel-deals/',
    officialOffers: [
      makeProgram('hotels.com', 'member', 'Member Prices & One Key Rewards', 'Unlock 10%+ instant savings on select hotels worldwide when signed in.', '10%+ Off', 'https://www.hotels.com/hotel-deals/')
    ]
  },
  {
    domain: 'dell.com',
    name: 'Dell',
    aliases: ['dell'],
    category: 'Tech',
    dealsUrl: 'https://www.dell.com/en-us/shop/deals',
    officialOffers: [
      makeProgram('dell.com', 'deals', 'Dell Official Deals & Coupon Page', 'Official Dell laptop, monitor, and desktop promo codes listed directly on Dell Deals.', 'Official Deals', 'https://www.dell.com/en-us/shop/deals'),
      makeProgram('dell.com', 'rewards', 'Dell Rewards & Student/Military Member Discounts', 'Verified students, teachers, and military members unlock exclusive Dell coupon savings.', 'Member Deals', 'https://www.dell.com/en-us/lp/students')
    ]
  },
  {
    domain: 'hp.com',
    name: 'HP',
    aliases: ['hp', 'hewlett packard'],
    category: 'Tech',
    dealsUrl: 'https://www.hp.com/us-en/shop/cv/deals',
    officialOffers: [
      makeProgram('hp.com', 'weekly', 'HP Weekly Deals & Coupon Codes', 'Official HP Store promo codes and weekly savings on laptops, printers, and ink.', 'Weekly Deals', 'https://www.hp.com/us-en/shop/cv/deals'),
      makeProgram('hp.com', 'epp', 'HP Education & Frontline Discounts (Up to 40% Off)', 'Register an eligible .edu email or verify via ID.me for up to 40% off select HP hardware.', 'Up to 40%', 'https://www.hp.com/us-en/shop/cv/education', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'lenovo.com',
    name: 'Lenovo',
    aliases: ['lenovo'],
    category: 'Tech',
    dealsUrl: 'https://www.lenovo.com/us/en/d/deals/',
    officialOffers: [
      makeProgram('lenovo.com', 'ecoupons', 'Lenovo Official eCoupon Deals', 'ThinkPad, Yoga, and Legion eCoupons posted directly on Lenovo Deals.', 'eCoupons', 'https://www.lenovo.com/us/en/d/deals/'),
      makeProgram('lenovo.com', 'idme', '5% Extra Off for Students, Teachers, Seniors & Military', 'Verify via ID.me at checkout to stack an extra 5% sitewide discount.', '5% Extra', 'https://www.lenovo.com/us/en/landingpage/students-and-teachers/')
    ]
  },
  {
    domain: 'apple.com',
    name: 'Apple',
    aliases: ['apple'],
    category: 'Tech',
    dealsUrl: 'https://www.apple.com/shop/refurbished',
    officialOffers: [
      makeProgram('apple.com', 'edu', 'Apple Education Store Pricing', 'Students, faculty, and staff save on Mac and iPad year-round with verified education pricing.', 'Edu Pricing', 'https://www.apple.com/us-edu/store', { conditions: { studentOnly: true } }),
      makeProgram('apple.com', 'refurb', 'Apple Certified Refurbished (Save up to 15%)', 'Official factory-refurbished Apple hardware with full 1-year Apple warranty.', 'Up to 15%', 'https://www.apple.com/shop/refurbished')
    ]
  },
  {
    domain: 'samsung.com',
    name: 'Samsung',
    aliases: ['samsung'],
    category: 'Tech',
    dealsUrl: 'https://www.samsung.com/us/shop/all-deals/',
    officialOffers: [
      makeProgram('samsung.com', 'offers', 'Samsung Offer Programs (Up to 30% Off)', 'Education, Workplace, First Responder, Military, and Government savings via Samsung Offers.', 'Up to 30%', 'https://www.samsung.com/us/shop/offer-program/'),
      makeProgram('samsung.com', 'tradein', 'Enhanced Trade-In Credits & Bundle Savings', 'Save on Galaxy, TVs, and appliances with instant trade-in credits and multi-item bundles.', 'Deals Hub', 'https://www.samsung.com/us/shop/all-deals/')
    ]
  },
  {
    domain: 'newegg.com',
    name: 'Newegg',
    aliases: ['newegg'],
    category: 'Tech',
    dealsUrl: 'https://www.newegg.com/todays-deals',
    officialOffers: [
      makeProgram('newegg.com', 'shellshocker', 'Newegg Shell Shocker & Promo Code Deals', 'Daily PC component promo codes and combo savings published on Today’s Deals.', 'Daily Deals', 'https://www.newegg.com/todays-deals')
    ]
  },
  {
    domain: 'bhphotovideo.com',
    name: 'B&H Photo Video',
    aliases: ['bhphoto', 'b&h', 'bhphotovideo'],
    category: 'Tech & Photo',
    dealsUrl: 'https://www.bhphotovideo.com/c/buy/rebates-promotions/ci/22144',
    officialOffers: [
      makeProgram('bhphotovideo.com', 'dealzone', 'B&H Deal Zone & Payboo Tax Savings', '24-hour flash camera/tech specials plus instant sales tax savings with Payboo.', 'Deal Zone', 'https://www.bhphotovideo.com/c/browse/Deal-Zone/ci/22145'),
      makeProgram('bhphotovideo.com', 'edu', 'EDU Advantage Student Discounts', 'Verified students save on select cameras, laptops, and audio gear.', 'Student', 'https://www.bhphotovideo.com/find/eduAdvantage.jsp', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'uniqlo.com',
    name: 'UNIQLO',
    aliases: ['uniqlo'],
    category: 'Apparel',
    dealsUrl: 'https://www.uniqlo.com/us/en/feature/limited-offers/women',
    officialOffers: [
      makeProgram('uniqlo.com', 'app', '$10 Off First App Order ($75+)', 'Download the UNIQLO app and link an account to receive a $10 welcome coupon on $75+.', '$10 Off', 'https://www.uniqlo.com/us/en/special-feature/app', { conditions: { appOnly: true, firstOrderOnly: true, minSpend: '$75' } }),
      makeProgram('uniqlo.com', 'limited', 'UNIQLO Weekly Limited-Time Offers', 'Weekly rotating member & online markdowns on essentials.', 'Weekly Offers', 'https://www.uniqlo.com/us/en/feature/limited-offers/women')
    ]
  },
  {
    domain: 'zara.com',
    name: 'Zara',
    aliases: ['zara'],
    category: 'Apparel',
    dealsUrl: 'https://www.zara.com',
    officialOffers: [
      makeProgram('zara.com', 'special-prices', 'Zara Special Prices Section', 'Official year-round Special Prices markdown collection across Women, Men, and Kids.', 'Special Prices', 'https://www.zara.com')
    ]
  },
  {
    domain: 'hm.com',
    name: 'H&M',
    aliases: ['h&m', 'hm'],
    category: 'Apparel',
    dealsUrl: 'https://www2.hm.com/en_us/sale.html',
    officialOffers: [
      makeProgram('hm.com', 'member', '10% Off Welcome Offer + Free Shipping ($40+)', 'Free H&M Membership includes a 10% welcome discount and free shipping on $40+ orders.', '10% Off', 'https://www2.hm.com/en_us/member/info.html', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'gap.com',
    name: 'Gap',
    aliases: ['gap'],
    category: 'Apparel',
    dealsUrl: 'https://www.gap.com/browse/category.do?cid=11900',
    officialOffers: [
      makeProgram('gap.com', 'email', 'Extra Welcome Savings via Gap Email/Text', 'New email or SMS subscribers receive a welcome code plus stackable Gap Good Rewards.', 'Welcome Offer', 'https://www.gap.com'),
      makeProgram('gap.com', 'rewards', 'Free Shipping on $50+ for Gap Good Rewards', 'Free Gap Good Rewards membership unlocks free shipping at $50+.', 'Free Ship', 'https://www.gap.com', { conditions: { minSpend: '$50' } })
    ]
  },
  {
    domain: 'oldnavy.gap.com',
    name: 'Old Navy',
    aliases: ['old navy', 'oldnavy'],
    category: 'Apparel',
    dealsUrl: 'https://oldnavy.gap.com/browse/category.do?cid=96964',
    officialOffers: [
      makeProgram('oldnavy.gap.com', 'deals', 'Old Navy Today Only Deals & Super Cash', 'Daily online flash promos and seasonal Super Cash redemption windows.', 'Daily Deals', 'https://oldnavy.gap.com')
    ]
  },
  {
    domain: 'lululemon.com',
    name: 'lululemon',
    aliases: ['lululemon'],
    category: 'Apparel',
    dealsUrl: 'https://shop.lululemon.com/c/we-made-too-much/n18mhd',
    officialOffers: [
      makeProgram('lululemon.com', 'wmtm', 'We Made Too Much Markdowns', 'Official weekly restocked markdowns on apparel and accessories.', 'Markdowns', 'https://shop.lululemon.com/c/we-made-too-much/n18mhd'),
      makeProgram('lululemon.com', 'heroes', '15% Off Military & First Responder Discount', 'Verified military personnel and first responders receive 15% off.', '15% Off', 'https://shop.lululemon.com/story/military-first-responder'),
      makeProgram('lululemon.com', 'ship', 'Free Standard Shipping & Returns', 'Complimentary standard shipping on every order, no minimum required.', 'Free Ship', 'https://shop.lululemon.com')
    ]
  },
  {
    domain: 'asos.com',
    name: 'ASOS',
    aliases: ['asos'],
    category: 'Apparel',
    dealsUrl: 'https://www.asos.com/us/women/sale/cat/?cid=7046',
    officialOffers: [
      makeProgram('asos.com', 'student', '10% Off Student Discount', 'Verified students get a personalized 10% off code through UNiDAYS / Student Beans.', '10% Off', 'https://www.asos.com/us/discover/students/asos-on-campus/student-validation/', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'nordstrom.com',
    name: 'Nordstrom',
    aliases: ['nordstrom'],
    category: 'Apparel & Retail',
    dealsUrl: 'https://www.nordstrom.com/browse/sale',
    officialOffers: [
      makeProgram('nordstrom.com', 'ship', 'Free Standard Shipping & Returns Every Day', 'No minimum spend required for standard shipping and returns at Nordstrom.', 'Free Ship', 'https://www.nordstrom.com/browse/customer-service/shipping-methods-and-charges'),
      makeProgram('nordstrom.com', 'sale', 'Nordstrom Sale & Limited-Time Offers', 'Markdowns across designer clothing, shoes, and beauty.', 'Sale', 'https://www.nordstrom.com/browse/sale')
    ]
  },
  {
    domain: 'macys.com',
    name: "Macy's",
    aliases: ["macy's", 'macys'],
    category: 'Retail',
    dealsUrl: 'https://www.macys.com/shop/sale',
    officialOffers: [
      makeProgram('macys.com', 'coupons', "Macy's Official Coupons & Promo Codes", 'Official rotating sitewide promo codes and Star Rewards passes listed on macys.com.', 'Coupons', 'https://www.macys.com/shop/coupons-deals')
    ]
  },
  {
    domain: 'kohls.com',
    name: "Kohl's",
    aliases: ["kohl's", 'kohls'],
    category: 'Retail',
    dealsUrl: 'https://www.kohls.com/sale-event/coupons-deals.jsp',
    officialOffers: [
      makeProgram('kohls.com', 'coupons', "Kohl's Official Coupons & Kohl's Cash", 'Stackable percentage-off codes, dollar-off coupons, and Kohl’s Cash earning windows.', 'Coupons', 'https://www.kohls.com/sale-event/coupons-deals.jsp')
    ]
  },
  {
    domain: 'wayfair.com',
    name: 'Wayfair',
    aliases: ['wayfair'],
    category: 'Home',
    dealsUrl: 'https://www.wayfair.com/daily-sales/',
    officialOffers: [
      makeProgram('wayfair.com', 'daily', 'Wayfair Daily Sales & Closeout Markdowns', 'Official daily limited-time markdowns and free shipping on most orders $35+.', 'Daily Sales', 'https://www.wayfair.com/daily-sales/', { conditions: { minSpend: '$35' } })
    ]
  },
  {
    domain: 'ikea.com',
    name: 'IKEA',
    aliases: ['ikea'],
    category: 'Home',
    dealsUrl: 'https://www.ikea.com/us/en/offers/',
    officialOffers: [
      makeProgram('ikea.com', 'family', 'IKEA Family Member Discounts & Free Coffee', 'Free IKEA Family membership unlocks lower member-only prices and seasonal offers.', 'Member Deals', 'https://www.ikea.com/us/en/offers/family-offers/')
    ]
  },
  {
    domain: 'homedepot.com',
    name: 'The Home Depot',
    aliases: ['home depot', 'homedepot'],
    category: 'Home Improvement',
    dealsUrl: 'https://www.homedepot.com/SpecialBuy/SpecialBuyOfTheDay',
    officialOffers: [
      makeProgram('homedepot.com', 'sbotd', 'Special Buy of the Day', '24-hour flash discounts on tools, appliances, and home improvement essentials.', 'Daily Deal', 'https://www.homedepot.com/SpecialBuy/SpecialBuyOfTheDay'),
      makeProgram('homedepot.com', 'military', '10% Military Discount', 'Verified active-duty, veterans, and spouses save 10% on eligible purchases.', '10% Off', 'https://www.homedepot.com/c/military')
    ]
  },
  {
    domain: 'lowes.com',
    name: "Lowe's",
    aliases: ["lowe's", 'lowes'],
    category: 'Home Improvement',
    dealsUrl: 'https://www.lowes.com/l/shop/deals',
    officialOffers: [
      makeProgram('lowes.com', 'deals', "Lowe's Deal of the Day & MyLowe's Rewards", 'Daily flash deals plus member points and free standard shipping for Silver+ members.', 'Daily Deals', 'https://www.lowes.com/l/shop/deals'),
      makeProgram('lowes.com', 'military', '10% Military Discount', 'Verified military members receive 10% off eligible items every day.', '10% Off', 'https://www.lowes.com/l/about/honor-our-military')
    ]
  },
  {
    domain: 'chewy.com',
    name: 'Chewy',
    aliases: ['chewy'],
    category: 'Pets',
    dealsUrl: 'https://www.chewy.com/b/deals-2723',
    officialOffers: [
      makeProgram('chewy.com', 'autoship', '35% Off First Autoship Order (+ 5% Ongoing)', 'Save up to 35% on your first Autoship order (capped per promotion) and 5% on future deliveries.', '35% Off', 'https://www.chewy.com/app/content/autoship', { conditions: { firstOrderOnly: true } }),
      makeProgram('chewy.com', 'egift', 'Spend $100, Get $30 eGift Card Promos', 'Frequent sitewide Chewy promo codes listed directly on the Today’s Deals banner.', 'Deals Hub', 'https://www.chewy.com/b/deals-2723')
    ]
  },
  {
    domain: 'allbirds.com',
    name: 'Allbirds',
    aliases: ['allbirds'],
    category: 'Footwear',
    dealsUrl: 'https://www.allbirds.com/collections/sale',
    officialOffers: [
      makeProgram('allbirds.com', 'sale', 'Allbirds Official Sale & ReRun', 'Browse seasonal color markdowns and gently used Allbirds ReRun savings.', 'Sale', 'https://www.allbirds.com/collections/sale')
    ]
  },
  {
    domain: 'gymshark.com',
    name: 'Gymshark',
    aliases: ['gymshark'],
    category: 'Activewear',
    dealsUrl: 'https://www.gymshark.com/collections/outlet',
    officialOffers: [
      makeProgram('gymshark.com', 'student', '10%–15% Off Student Discount', 'Verify student status via Student Beans or UNiDAYS for a personal discount code.', 'Student', 'https://www.gymshark.com/pages/student-discount', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'patagonia.com',
    name: 'Patagonia',
    aliases: ['patagonia'],
    category: 'Outdoor',
    dealsUrl: 'https://www.patagonia.com/shop/web-specials',
    officialOffers: [
      makeProgram('patagonia.com', 'specials', 'Patagonia Web Specials & Worn Wear', 'Past-season gear markdowns and certified Worn Wear recycled savings.', 'Web Specials', 'https://www.patagonia.com/shop/web-specials')
    ]
  },
  {
    domain: 'rei.com',
    name: 'REI',
    aliases: ['rei'],
    category: 'Outdoor',
    dealsUrl: 'https://www.rei.com/rei-garage',
    officialOffers: [
      makeProgram('rei.com', 'outlet', 'REI Outlet & Member 20% Coupon Events', 'REI Co-op members receive periodic 20% off one full-price item coupons and 10% annual Co-op Member Reward.', 'Outlet', 'https://www.rei.com/rei-garage')
    ]
  },
  {
    domain: 'footlocker.com',
    name: 'Foot Locker',
    aliases: ['foot locker', 'footlocker'],
    category: 'Footwear',
    dealsUrl: 'https://www.footlocker.com/category/sale.html',
    officialOffers: [
      makeProgram('footlocker.com', 'flx', 'FLX Rewards Free Shipping & Military 10% Off', 'Free FLX membership unlocks free shipping with no minimum plus points for rewards.', 'Free Ship', 'https://www.footlocker.com/flx.html')
    ]
  },
  {
    domain: 'shein.com',
    name: 'SHEIN',
    aliases: ['shein'],
    category: 'Apparel',
    dealsUrl: 'https://us.shein.com/campaigns/coupons',
    officialOffers: [
      makeProgram('shein.com', 'coupons', 'SHEIN Official Coupon Center', 'Account coupon center provides tiered threshold coupons and new-user savings.', 'Coupons', 'https://us.shein.com')
    ]
  },
  {
    domain: 'aliexpress.com',
    name: 'AliExpress',
    aliases: ['aliexpress'],
    category: 'Marketplace',
    dealsUrl: 'https://www.aliexpress.com',
    officialOffers: [
      makeProgram('aliexpress.com', 'welcome', 'Welcome Deal & Choice Multi-Buy Savings', 'New shoppers qualify for a Welcome Deal and bundled free-shipping Choice discounts.', 'Welcome Deal', 'https://www.aliexpress.com', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'temu.com',
    name: 'Temu',
    aliases: ['temu'],
    category: 'Marketplace',
    dealsUrl: 'https://www.temu.com',
    officialOffers: [
      makeProgram('temu.com', 'coupons', 'App Coupon Bundles & Free Standard Shipping', 'Temu app offers rotating coupon bundles and free standard shipping on most orders.', 'App Deals', 'https://www.temu.com')
    ]
  },
  {
    domain: 'shopify.com',
    name: 'Shopify',
    aliases: ['shopify'],
    category: 'SaaS',
    dealsUrl: 'https://www.shopify.com/pricing',
    officialOffers: [
      makeProgram('shopify.com', 'trial', 'Free Trial + Introductory $1/mo First Months', 'New stores qualify for a free trial followed by introductory promotional pricing.', 'Intro Offer', 'https://www.shopify.com/pricing', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'godaddy.com',
    name: 'GoDaddy',
    aliases: ['godaddy'],
    category: 'Domains & Hosting',
    dealsUrl: 'https://www.godaddy.com/promos/coupon-codes',
    officialOffers: [
      makeProgram('godaddy.com', 'promos', 'GoDaddy Official Promo Codes', 'Official first-year domain, hosting, and SSL promo codes published by GoDaddy.', 'Promo Hub', 'https://www.godaddy.com/promos/coupon-codes')
    ]
  },
  {
    domain: 'namecheap.com',
    name: 'Namecheap',
    aliases: ['namecheap'],
    category: 'Domains & Hosting',
    dealsUrl: 'https://www.namecheap.com/promos/coupons/',
    officialOffers: [
      makeProgram('namecheap.com', 'coupons', 'Namecheap Monthly Coupon Codes', 'Official monthly promo codes for domain registrations, transfers, SSL, and hosting.', 'Monthly Codes', 'https://www.namecheap.com/promos/coupons/')
    ]
  },
  {
    domain: 'hostinger.com',
    name: 'Hostinger',
    aliases: ['hostinger'],
    category: 'Domains & Hosting',
    dealsUrl: 'https://www.hostinger.com/web-hosting',
    officialOffers: [
      makeProgram('hostinger.com', 'annual', 'Multi-Year Hosting Discounts & Free Domain', '12–48 month plans include steep introductory savings plus a free domain for year 1.', 'Intro Savings', 'https://www.hostinger.com/web-hosting')
    ]
  },
  {
    domain: 'digitalocean.com',
    name: 'DigitalOcean',
    aliases: ['digitalocean', 'digital ocean'],
    category: 'Cloud',
    dealsUrl: 'https://www.digitalocean.com/try/free-trial',
    officialOffers: [
      makeProgram('digitalocean.com', 'trial', '$200 Free Credit for 60 Days (New Accounts)', 'New DigitalOcean accounts receive $200 in cloud credits valid for 60 days.', '$200 Credit', 'https://www.digitalocean.com/try/free-trial', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'notion.so',
    name: 'Notion',
    aliases: ['notion'],
    category: 'SaaS',
    dealsUrl: 'https://www.notion.so/pricing',
    officialOffers: [
      makeProgram('notion.so', 'edu', 'Free Notion Plus Plan for Students & Educators', 'Sign up with an eligible university email to unlock Notion Plus features free.', 'Free Edu', 'https://www.notion.so/product/notion-for-education', { conditions: { studentOnly: true } }),
      makeProgram('notion.so', 'annual', 'Save ~20% with Annual Billing', 'Switching paid workspace plans from monthly to annual billing saves ~20%.', '20% Off', 'https://www.notion.so/pricing')
    ]
  },
  {
    domain: 'canva.com',
    name: 'Canva',
    aliases: ['canva'],
    category: 'SaaS',
    dealsUrl: 'https://www.canva.com/pricing/',
    officialOffers: [
      makeProgram('canva.com', 'trial', '30-Day Free Canva Pro Trial & Annual Savings', 'Try Canva Pro free for 30 days and save when choosing annual billing.', 'Free Trial', 'https://www.canva.com/pro/'),
      makeProgram('canva.com', 'nonprofit', 'Free Canva Pro for Registered Nonprofits & K–12 Schools', 'Eligible nonprofits and K–12 educators qualify for Canva Pro at zero cost.', '100% Free', 'https://www.canva.com/canva-for-nonprofits/')
    ]
  },
  {
    domain: 'adobe.com',
    name: 'Adobe',
    aliases: ['adobe', 'creative cloud'],
    category: 'Software',
    dealsUrl: 'https://www.adobe.com/creativecloud/plans.html',
    officialOffers: [
      makeProgram('adobe.com', 'student', '60%+ Off Creative Cloud for Students & Teachers', 'Verified students and teachers get Creative Cloud All Apps at major education savings.', '60%+ Off', 'https://www.adobe.com/creativecloud/buy/students.html', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'spotify.com',
    name: 'Spotify',
    aliases: ['spotify'],
    category: 'Entertainment',
    dealsUrl: 'https://www.spotify.com/premium/',
    officialOffers: [
      makeProgram('spotify.com', 'student', '50% Off Spotify Premium Student', 'Verified college students get Premium Student at half price.', '50% Off', 'https://www.spotify.com/student/', { conditions: { studentOnly: true } })
    ]
  },
  {
    domain: 'nordvpn.com',
    name: 'NordVPN',
    aliases: ['nordvpn', 'nord vpn'],
    category: 'Security',
    dealsUrl: 'https://nordvpn.com/offer/',
    officialOffers: [
      makeProgram('nordvpn.com', 'multiyear', '2-Year Plan Bundle Discounts + 30-Day Guarantee', 'Longer multi-year subscriptions unlock NordVPN’s largest percentage discounts.', 'Multi-Year', 'https://nordvpn.com/pricing/')
    ]
  },
  {
    domain: 'expressvpn.com',
    name: 'ExpressVPN',
    aliases: ['expressvpn'],
    category: 'Security',
    dealsUrl: 'https://www.expressvpn.com/order',
    officialOffers: [
      makeProgram('expressvpn.com', 'annual', '12-Month Plan Bonus Months + 30-Day Guarantee', 'Annual plans include bonus complimentary months compared to monthly billing.', 'Annual Deal', 'https://www.expressvpn.com/order')
    ]
  },
  {
    domain: 'audible.com',
    name: 'Audible',
    aliases: ['audible'],
    category: 'Entertainment',
    dealsUrl: 'https://www.audible.com/ep/memberbenefits',
    officialOffers: [
      makeProgram('audible.com', 'trial', '30-Day Free Trial (1–2 Free Audiobook Credits)', 'New Audible members get a 30-day free trial (Prime members often get 2 free credits).', 'Free Trial', 'https://www.audible.com', { conditions: { firstOrderOnly: true } })
    ]
  },
  {
    domain: 'bookshop.org',
    name: 'Bookshop.org',
    aliases: ['bookshop', 'bookshop.org'],
    category: 'Books',
    dealsUrl: 'https://bookshop.org/lists/special-offers',
    officialOffers: [
      makeProgram('bookshop.org', 'offers', 'Bookshop.org Special Offers & Bestsellers', 'Rotating publisher discounts supporting local independent bookstores.', 'Offers', 'https://bookshop.org/lists/special-offers')
    ]
  },
  {
    domain: 'vistaprint.com',
    name: 'VistaPrint',
    aliases: ['vistaprint'],
    category: 'Print & Business',
    dealsUrl: 'https://www.vistaprint.com/deals',
    officialOffers: [
      makeProgram('vistaprint.com', 'deals', 'VistaPrint Official Deals & Promo Codes', 'Official seasonal promo codes for business cards, signage, and marketing materials.', 'Promo Hub', 'https://www.vistaprint.com/deals')
    ]
  },

  // --- India (IN) Top Shopping & Consumer Platforms ---
  {
    domain: 'amazon.in',
    name: 'Amazon India',
    region: 'IN',
    aliases: ['amazon india', 'amazon in', 'amzn in'],
    category: 'Marketplace · India',
    dealsUrl: 'https://www.amazon.in/deals',
    officialOffers: [
      makeProgram('amazon.in', 'coupons', 'Amazon India Clip-on Coupons', 'Collect instant digital coupons directly on product pages and in the Coupons hub.', 'Coupons', 'https://www.amazon.in/coupons'),
      makeProgram('amazon.in', 'deals', "Today's Deals & Great Indian Savings", 'Daily Lightning Deals, Top Deals, and festival markdowns across India.', 'Daily Deals', 'https://www.amazon.in/deals'),
      makeProgram('amazon.in', 'icici', '5% Unlimited Cashback with Amazon Pay ICICI Card', 'Prime members earn 5% cashback (3% non-Prime) plus No Cost EMI & bank instant discounts.', '5% Cashback', 'https://www.amazon.in/cbcc', { conditions: { bankOffer: 'Amazon Pay ICICI' } }),
      makeProgram('amazon.in', 'prime', 'Free Fast Delivery on Prime & Orders ₹499+', 'Prime members receive free 1-day/2-day delivery; standard orders ₹499+ ship free.', 'Free Delivery', 'https://www.amazon.in/amazonprime', { conditions: { minSpend: '₹499' } })
    ]
  },
  {
    domain: 'flipkart.com',
    name: 'Flipkart',
    region: 'IN',
    aliases: ['flipkart', 'fk'],
    category: 'Marketplace · India',
    dealsUrl: 'https://www.flipkart.com/offers-store',
    officialOffers: [
      makeProgram('flipkart.com', 'offers-store', 'Flipkart Offer Zone & Deal of the Day', 'Official daily offers, combo deals, and electronics price drops.', 'Offers Hub', 'https://www.flipkart.com/offers-store'),
      makeProgram('flipkart.com', 'axis', '5% Cashback with Flipkart Axis Bank Card', 'Unlimited 5% cashback on Flipkart purchases plus seasonal SBI/HDFC/ICICI bank instant discounts.', '5% Cashback', 'https://www.flipkart.com/flipkart-axis-bank-credit-card-store', { conditions: { bankOffer: 'Flipkart Axis' } }),
      makeProgram('flipkart.com', 'supercoins', 'Flipkart SuperCoins & Plus Rewards', 'Earn SuperCoins on every eligible order to redeem for extra rupee discounts and partner vouchers.', 'SuperCoins', 'https://www.flipkart.com/supercoin')
    ]
  },
  {
    domain: 'myntra.com',
    name: 'Myntra',
    region: 'IN',
    aliases: ['myntra'],
    category: 'Fashion · India',
    dealsUrl: 'https://www.myntra.com/shop/offers',
    officialOffers: [
      makeProgram('myntra.com', 'coupon-hub', 'Myntra Official On-Cart Coupon Hub', 'View and apply active brand and cart-value coupons directly in your Myntra bag.', 'Coupons Hub', 'https://www.myntra.com/shop/offers'),
      makeProgram('myntra.com', 'welcome', 'Flat ₹300–₹500 Off First Myntra Order', 'New shoppers typically receive an introductory coupon code on their first app/web purchase.', 'New User', 'https://www.myntra.com', { conditions: { firstOrderOnly: true } }),
      makeProgram('myntra.com', 'kotak', 'Myntra Kotak Card & Bank Instant Discounts', 'Extra 7.5%–10% instant bank discounts during EORS and seasonal sales.', 'Bank Offer', 'https://www.myntra.com/kotak-bank', { conditions: { bankOffer: 'Kotak / Bank Offer' } })
    ]
  },
  {
    domain: 'ajio.com',
    name: 'AJIO',
    region: 'IN',
    aliases: ['ajio', 'reliance ajio'],
    category: 'Fashion · India',
    dealsUrl: 'https://www.ajio.com/s/deals-of-the-day',
    officialOffers: [
      makeProgram('ajio.com', 'coupons', 'AJIO Official Coupon & Big Bold Sale Deals', 'In-bag tiered coupons on Reliance Trends, Indie, and international fashion brands.', 'Coupons Hub', 'https://www.ajio.com'),
      makeProgram('ajio.com', 'supercash', 'AJIO Wallet / RelianceOne SuperCash', 'Earn and redeem SuperCash & RelianceOne points alongside active cart coupons.', 'Cashback', 'https://www.ajio.com'),
      makeProgram('ajio.com', 'bank', 'Instant Bank & UPI Discounts on ₹2,999+', 'Extra 10% instant discount on eligible HDFC, ICICI, SBI, and RuPay cards during offers.', 'Bank Offer', 'https://www.ajio.com', { conditions: { minSpend: '₹2,999', bankOffer: 'Bank / RuPay' } })
    ]
  },
  {
    domain: 'nykaa.com',
    name: 'Nykaa',
    region: 'IN',
    aliases: ['nykaa'],
    category: 'Beauty · India',
    dealsUrl: 'https://www.nykaa.com/offers.html',
    officialOffers: [
      makeProgram('nykaa.com', 'offers', 'Nykaa Official Offers & Free Gift Combos', 'Official beauty coupon codes, BOGO brand offers, and complimentary mini gifts.', 'Offers Hub', 'https://www.nykaa.com/offers.html'),
      makeProgram('nykaa.com', 'welcome', 'Extra ₹200–₹400 Off First Order + Free Shipping', 'New Nykaa accounts receive a first-order coupon plus free shipping on ₹299+.', 'New User', 'https://www.nykaa.com/offers.html', { conditions: { firstOrderOnly: true, minSpend: '₹299' } }),
      makeProgram('nykaa.com', 'prive', 'Nykaa Prive Loyalty Rewards & Birthday Gift', 'Free Prive tier unlocks bonus reward points and member-only sale access.', 'Prive Club', 'https://www.nykaa.com/nykaa-prive')
    ]
  },
  {
    domain: 'meesho.com',
    name: 'Meesho',
    region: 'IN',
    aliases: ['meesho'],
    category: 'Value Shopping · India',
    dealsUrl: 'https://www.meesho.com',
    officialOffers: [
      makeProgram('meesho.com', 'first-order', 'First-Order App Discount & Zero Delivery Fee', 'New users get welcome savings and free standard delivery across India.', 'New User', 'https://www.meesho.com', { conditions: { firstOrderOnly: true } }),
      makeProgram('meesho.com', 'upi', 'Extra Prepaid & UPI Instant Savings', 'Choose UPI or online payment at checkout for extra instant rupee savings over COD.', 'UPI Savings', 'https://www.meesho.com', { conditions: { bankOffer: 'UPI Offer' } })
    ]
  },
  {
    domain: 'tatacliq.com',
    name: 'Tata CLiQ',
    region: 'IN',
    aliases: ['tatacliq', 'tata cliq', 'tata cliq luxury'],
    category: 'Retail & Luxury · India',
    dealsUrl: 'https://www.tatacliq.com/offers',
    officialOffers: [
      makeProgram('tatacliq.com', 'offers', 'Tata CLiQ Bank & Brand Offers Hub', 'Official Tata CLiQ instant bank offers, electronics markdowns, and coupon codes.', 'Offers Hub', 'https://www.tatacliq.com/offers'),
      makeProgram('tatacliq.com', 'neupass', 'Earn & Redeem Tata NeuCoins via NeuPass', 'Earn up to 5% NeuCoins on eligible purchases and redeem 1 NeuCoin = ₹1 at checkout.', '5% NeuCoins', 'https://www.tatacliq.com', { conditions: { bankOffer: 'Tata Neu / UPI' } })
    ]
  },
  {
    domain: 'croma.com',
    name: 'Croma',
    region: 'IN',
    aliases: ['croma', 'tata croma'],
    category: 'Electronics · India',
    dealsUrl: 'https://www.croma.com/lp-deals-of-the-week',
    officialOffers: [
      makeProgram('croma.com', 'deals', 'Croma Deals of the Week & Bank Instant Discounts', 'Official instant bank cashback with HDFC, ICICI, Axis, and SBI cards plus No Cost EMI.', 'Bank Offer', 'https://www.croma.com/lp-deals-of-the-week', { conditions: { bankOffer: 'HDFC / ICICI / SBI' } }),
      makeProgram('croma.com', 'neupass', '5% NeuCoins + Exchange Bonus on Electronics', 'Earn Tata NeuCoins on Croma orders and stack device exchange bonuses.', '5% NeuCoins', 'https://www.croma.com')
    ]
  },
  {
    domain: 'reliancedigital.in',
    name: 'Reliance Digital',
    region: 'IN',
    aliases: ['reliance digital', 'reliancedigital'],
    category: 'Electronics · India',
    dealsUrl: 'https://www.reliancedigital.in/page/offers',
    officialOffers: [
      makeProgram('reliancedigital.in', 'offers', 'Reliance Digital Official Bank & Brand Cashback', 'Up to 10% instant bank discount on HDFC, ICICI, SBI, and Axis cards on appliances & tech.', 'Bank Offer', 'https://www.reliancedigital.in/page/offers', { conditions: { bankOffer: 'HDFC / ICICI / SBI' } }),
      makeProgram('reliancedigital.in', 'emi', 'No Cost EMI & Digital India Sale Specials', 'Zero-interest EMI options and storewide seasonal festival discounts.', 'No Cost EMI', 'https://www.reliancedigital.in')
    ]
  },
  {
    domain: 'jiomart.com',
    name: 'JioMart',
    region: 'IN',
    aliases: ['jiomart', 'jio mart'],
    category: 'Grocery & Retail · India',
    dealsUrl: 'https://www.jiomart.com/promotions',
    officialOffers: [
      makeProgram('jiomart.com', 'promotions', 'JioMart Daily Deals & Coupon Promotions', 'Official grocery, electronics, and household promo codes and Super Saver prices.', 'Promotions', 'https://www.jiomart.com/promotions'),
      makeProgram('jiomart.com', 'free-delivery', 'Free Home Delivery with Zero Minimum on Groceries', 'Free scheduled delivery on eligible JioMart grocery orders plus RelianceOne loyalty rewards.', 'Free Delivery', 'https://www.jiomart.com')
    ]
  },
  {
    domain: 'bigbasket.com',
    name: 'bigbasket',
    region: 'IN',
    aliases: ['bigbasket', 'big basket', 'bb'],
    category: 'Grocery · India',
    dealsUrl: 'https://www.bigbasket.com/offers/',
    officialOffers: [
      makeProgram('bigbasket.com', 'offers', 'bigbasket Bank, Wallet & Tata Neu Offers', 'Weekly 10% instant bank discounts on ₹1,500+ plus 5% NeuCoins with Tata Neu HDFC Card.', 'Bank Offer', 'https://www.bigbasket.com/offers/', { conditions: { minSpend: '₹1,500', bankOffer: 'Tata Neu / Bank' } })
    ]
  },
  {
    domain: 'swiggy.com',
    name: 'Swiggy',
    region: 'IN',
    aliases: ['swiggy', 'swiggy instamart'],
    category: 'Food & Instant · India',
    dealsUrl: 'https://www.swiggy.com/offers',
    officialOffers: [
      makeProgram('swiggy.com', 'one', 'Swiggy One Free Delivery + Extra 30% Off Partner Restaurants', 'Swiggy One removes delivery fees above ₹149 and unlocks extra member restaurant discounts.', 'Free Delivery', 'https://www.swiggy.com/swiggy-one', { conditions: { minSpend: '₹149' } }),
      makeProgram('swiggy.com', 'hdfc', '10% Cashback with Swiggy HDFC Bank Credit Card', 'Save 10% on Swiggy food, Instamart, and Dineout (plus 5% on major online shopping).', '10% Cashback', 'https://www.swiggy.com', { conditions: { bankOffer: 'HDFC Bank' } })
    ]
  },
  {
    domain: 'zomato.com',
    name: 'Zomato',
    region: 'IN',
    aliases: ['zomato'],
    category: 'Food Delivery · India',
    dealsUrl: 'https://www.zomato.com',
    officialOffers: [
      makeProgram('zomato.com', 'gold', 'Zomato Gold Free Delivery + Extra Dining & Delivery Offers', 'Complimentary delivery on orders ₹199+ within 7 km plus up to 30% extra dining/delivery offers.', 'Gold Offers', 'https://www.zomato.com/gold', { conditions: { minSpend: '₹199' } })
    ]
  },
  {
    domain: 'blinkit.com',
    name: 'Blinkit',
    region: 'IN',
    aliases: ['blinkit', 'grofers'],
    category: 'Quick Commerce · India',
    dealsUrl: 'https://blinkit.com',
    officialOffers: [
      makeProgram('blinkit.com', 'bank', 'Instant Bank & UPI Discounts on Quick Groceries', 'Rotating RuPay, HDFC, ICICI, and Mobikwik offers visible in the Blinkit cart coupon drawer.', 'Bank Offer', 'https://blinkit.com', { conditions: { bankOffer: 'Bank / UPI' } })
    ]
  },
  {
    domain: 'zeptonow.com',
    name: 'Zepto',
    region: 'IN',
    aliases: ['zepto', 'zeptonow'],
    category: 'Quick Commerce · India',
    dealsUrl: 'https://www.zeptonow.com',
    officialOffers: [
      makeProgram('zeptonow.com', 'pass', 'Zepto Pass Free Delivery & Daily Member Discounts', 'Free delivery on orders ₹99+ and extra member-only price drops on groceries and essentials.', 'Free Delivery', 'https://www.zeptonow.com', { conditions: { minSpend: '₹99' } })
    ]
  },
  {
    domain: 'firstcry.com',
    name: 'FirstCry',
    region: 'IN',
    aliases: ['firstcry', 'first cry'],
    category: 'Baby & Kids · India',
    dealsUrl: 'https://www.firstcry.com/offers',
    officialOffers: [
      makeProgram('firstcry.com', 'offers', 'FirstCry Official Coupon & Club Cash Hub', 'Daily category promo codes on baby gear, fashion, and diapers published in the Offers hub.', 'Coupons Hub', 'https://www.firstcry.com/offers')
    ]
  },
  {
    domain: 'lenskart.com',
    name: 'Lenskart',
    region: 'IN',
    aliases: ['lenskart'],
    category: 'Eyewear · India',
    dealsUrl: 'https://www.lenskart.com/offers.html',
    officialOffers: [
      makeProgram('lenskart.com', 'gold', 'Lenskart Gold Membership (Buy 1 Get 1 Free)', 'Unlock BOGO across Vincent Chase, John Jacobs, and eyewear collections.', 'BOGO', 'https://www.lenskart.com/lenskart-gold')
    ]
  },
  {
    domain: 'snapdeal.com',
    name: 'Snapdeal',
    region: 'IN',
    aliases: ['snapdeal'],
    category: 'Value Shopping · India',
    dealsUrl: 'https://www.snapdeal.com/offers/deal-of-the-day',
    officialOffers: [
      makeProgram('snapdeal.com', 'deals', 'Snapdeal Deal of the Day & Prepaid Bank Offers', 'Daily budget deals plus instant prepaid card and wallet discounts.', 'Daily Deals', 'https://www.snapdeal.com/offers/deal-of-the-day')
    ]
  },
  {
    domain: 'boat-lifestyle.com',
    name: 'boAt',
    region: 'IN',
    aliases: ['boat', 'boat lifestyle'],
    category: 'Audio & Wearables · India',
    dealsUrl: 'https://www.boat-lifestyle.com/collections/daily-deals',
    officialOffers: [
      makeProgram('boat-lifestyle.com', 'deals', 'boAt Daily Deals & Extra 5% Prepaid/UPI Discount', 'Official flash deals plus extra prepaid savings via UPI and partner wallets.', 'Daily Deals', 'https://www.boat-lifestyle.com/collections/daily-deals', { conditions: { bankOffer: 'UPI Offer' } })
    ]
  },
  {
    domain: 'mamaearth.in',
    name: 'Mamaearth',
    region: 'IN',
    aliases: ['mamaearth'],
    category: 'Personal Care · India',
    dealsUrl: 'https://mamaearth.in/offers',
    officialOffers: [
      makeProgram('mamaearth.in', 'offers', 'Mamaearth Official BOGO & 5% Prepaid Cashback', 'Official sitewide coupon codes, BOGO events, and extra 5% prepaid discount.', 'Offers Hub', 'https://mamaearth.in/offers')
    ]
  },
  {
    domain: 'purplle.com',
    name: 'Purplle',
    region: 'IN',
    aliases: ['purplle'],
    category: 'Beauty · India',
    dealsUrl: 'https://www.purplle.com/offers',
    officialOffers: [
      makeProgram('purplle.com', 'offers', 'Purplle Official Coupons & Elite Membership', 'Rotating app/web promo codes, free gifts, and Elite free shipping.', 'Offers Hub', 'https://www.purplle.com/offers')
    ]
  },
  {
    domain: 'pepperfry.com',
    name: 'Pepperfry',
    region: 'IN',
    aliases: ['pepperfry'],
    category: 'Furniture & Home · India',
    dealsUrl: 'https://www.pepperfry.com/offers.html',
    officialOffers: [
      makeProgram('pepperfry.com', 'offers', 'Pepperfry Official Coupons & Bank No-Cost EMI', 'Official furniture promo codes plus instant bank discounts on ₹10,000+.', 'Offers Hub', 'https://www.pepperfry.com/offers.html', { conditions: { minSpend: '₹10,000', bankOffer: 'Bank / EMI' } })
    ]
  },
  {
    domain: '1mg.com',
    name: 'Tata 1mg',
    region: 'IN',
    aliases: ['1mg', 'tata 1mg'],
    category: 'Pharmacy · India',
    dealsUrl: 'https://www.1mg.com/offers',
    officialOffers: [
      makeProgram('1mg.com', 'offers', 'Tata 1mg Medicine Coupons & Care Plan (Up to 25% Off)', 'Official medicine & lab test promo codes plus Tata NeuCoins rewards.', 'Offers Hub', 'https://www.1mg.com/offers')
    ]
  },
  {
    domain: 'pharmeasy.in',
    name: 'PharmEasy',
    region: 'IN',
    aliases: ['pharmeasy'],
    category: 'Pharmacy · India',
    dealsUrl: 'https://pharmeasy.in/offers',
    officialOffers: [
      makeProgram('pharmeasy.in', 'offers', 'PharmEasy Official Coupons & Plus Membership', 'Official medicine discount codes, diagnostic combos, and wallet cashback.', 'Offers Hub', 'https://pharmeasy.in/offers')
    ]
  },
  {
    domain: 'makemytrip.com',
    name: 'MakeMyTrip',
    region: 'IN',
    aliases: ['makemytrip', 'mmt'],
    category: 'Travel · India',
    dealsUrl: 'https://www.makemytrip.com/daily-deals/',
    officialOffers: [
      makeProgram('makemytrip.com', 'deals', 'MakeMyTrip Official Flight & Hotel Promo Codes', 'Official daily bank promo codes (ICICI, HDFC, Axis, SBI) published on MakeMyTrip Deals.', 'Deals Hub', 'https://www.makemytrip.com/daily-deals/', { conditions: { bankOffer: 'ICICI / HDFC / SBI' } })
    ]
  },
  {
    domain: 'goibibo.com',
    name: 'Goibibo',
    region: 'IN',
    aliases: ['goibibo'],
    category: 'Travel · India',
    dealsUrl: 'https://www.goibibo.com/offers/',
    officialOffers: [
      makeProgram('goibibo.com', 'offers', 'Goibibo Flight, Bus & Hotel Offer Codes', 'Official bank & goCash instant discounts listed in Goibibo Offers.', 'Offers Hub', 'https://www.goibibo.com/offers/')
    ]
  },
  {
    domain: 'cleartrip.com',
    name: 'Cleartrip',
    region: 'IN',
    aliases: ['cleartrip'],
    category: 'Travel · India',
    dealsUrl: 'https://www.cleartrip.com/offers/india',
    officialOffers: [
      makeProgram('cleartrip.com', 'offers', 'Cleartrip India Travel Coupons & SuperCoins', 'Official flight & hotel discount codes plus Flipkart SuperCoins redemption.', 'Offers Hub', 'https://www.cleartrip.com/offers/india')
    ]
  },
  {
    domain: 'bookmyshow.com',
    name: 'BookMyShow',
    region: 'IN',
    aliases: ['bookmyshow', 'bms'],
    category: 'Tickets & Events · India',
    dealsUrl: 'https://in.bookmyshow.com/offers',
    officialOffers: [
      makeProgram('bookmyshow.com', 'offers', 'BookMyShow BOGO Bank & Credit Card Offers', 'Buy 1 Get 1 movie ticket offers across ICICI, HDFC, Axis, Kotak, and RuPay cards.', 'BOGO / Bank', 'https://in.bookmyshow.com/offers', { conditions: { bankOffer: 'Credit / Debit Cards' } })
    ]
  },
  {
    domain: 'decathlon.in',
    name: 'Decathlon India',
    region: 'IN',
    aliases: ['decathlon', 'decathlon india'],
    category: 'Sports · India',
    dealsUrl: 'https://www.decathlon.in/c/clearance-sale-22854',
    officialOffers: [
      makeProgram('decathlon.in', 'clearance', 'Decathlon India Clearance & Free Store Pickup', 'Official sports gear markdowns plus free click-and-collect store pickup.', 'Clearance', 'https://www.decathlon.in/c/clearance-sale-22854')
    ]
  },
  {
    domain: 'shoppersstop.com',
    name: 'Shoppers Stop',
    region: 'IN',
    aliases: ['shoppers stop', 'shoppersstop'],
    category: 'Apparel & Beauty · India',
    dealsUrl: 'https://www.shoppersstop.com/offers',
    officialOffers: [
      makeProgram('shoppersstop.com', 'offers', 'Shoppers Stop Official Coupons & First Citizen Rewards', 'Official brand coupons, First Citizen member points, and bank weekend discounts.', 'Offers Hub', 'https://www.shoppersstop.com/offers')
    ]
  },
  {
    domain: 'bewakoof.com',
    name: 'Bewakoof',
    region: 'IN',
    aliases: ['bewakoof'],
    category: 'Apparel · India',
    dealsUrl: 'https://www.bewakoof.com/offers',
    officialOffers: [
      makeProgram('bewakoof.com', 'tribe', 'Bewakoof Tribe Member Pricing & Combo Packs', 'Tribe members save extra on graphic tees, joggers, and official combo deals.', 'Tribe Deals', 'https://www.bewakoof.com/offers')
    ]
  },
  {
    domain: 'nykaafashion.com',
    name: 'Nykaa Fashion',
    region: 'IN',
    aliases: ['nykaa fashion', 'nykaafashion'],
    category: 'Fashion · India',
    dealsUrl: 'https://www.nykaafashion.com/offers',
    officialOffers: [
      makeProgram('nykaafashion.com', 'offers', 'Nykaa Fashion Official Coupons & Hidden Gems', 'Curated Indian & global fashion offers and first-order app discounts.', 'Offers Hub', 'https://www.nykaafashion.com/offers')
    ]
  },
  {
    domain: 'dominos.co.in',
    name: "Domino's India",
    region: 'IN',
    aliases: ["domino's india", 'dominos india', 'dominos'],
    category: 'Food · India',
    dealsUrl: 'https://www.dominos.co.in/great-deals/online-pizza-coupons',
    officialOffers: [
      makeProgram('dominos.co.in', 'coupons', "Domino's India Official Online Pizza Coupons", 'Official everyday value combos, Cheesy Rewards, and new-user pizza coupons.', 'Coupons Hub', 'https://www.dominos.co.in/great-deals/online-pizza-coupons')
    ]
  }
];

const BY_DOMAIN = new Map();
const BY_ALIAS = new Map();

for (const entry of STORE_CATALOG) {
  const normalizedDomain = entry.domain.toLowerCase();
  BY_DOMAIN.set(normalizedDomain, entry);
  BY_ALIAS.set(entry.name.toLowerCase(), entry);
  for (const alias of entry.aliases || []) {
    BY_ALIAS.set(alias.toLowerCase(), entry);
  }
}

export function findStoreByDomain(domain) {
  if (!domain) return null;
  const lower = String(domain).toLowerCase().replace(/^www\./, '');
  if (BY_DOMAIN.has(lower)) return BY_DOMAIN.get(lower);

  // Also check suffix match for subdomains like shop.lululemon.com or us.shein.com
  for (const [catalogDomain, entry] of BY_DOMAIN.entries()) {
    if (lower === catalogDomain || lower.endsWith(`.${catalogDomain}`)) {
      return entry;
    }
  }
  return null;
}

export function findStoreByQuery(query) {
  if (!query) return null;
  const cleaned = String(query).trim().toLowerCase();
  if (!cleaned) return null;
  if (BY_ALIAS.has(cleaned)) return BY_ALIAS.get(cleaned);
  if (BY_DOMAIN.has(cleaned)) return BY_DOMAIN.get(cleaned);
  return null;
}

export function searchCatalogStores(query, limit = 8) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) {
    return STORE_CATALOG.slice(0, limit);
  }

  const scored = [];
  for (const store of STORE_CATALOG) {
    const nameLower = store.name.toLowerCase();
    const domLower = store.domain.toLowerCase();
    const aliases = (store.aliases || []).map((a) => a.toLowerCase());

    let rank = 0;
    if (domLower === q || nameLower === q || aliases.includes(q)) {
      rank = 100;
    } else if (domLower.startsWith(q) || nameLower.startsWith(q) || aliases.some((a) => a.startsWith(q))) {
      rank = 70;
    } else if (domLower.includes(q) || nameLower.includes(q) || store.category.toLowerCase().includes(q) || aliases.some((a) => a.includes(q))) {
      rank = 40;
    }

    if (rank > 0) {
      scored.push({ store, rank });
    }
  }

  scored.sort((a, b) => b.rank - a.rank || a.store.name.localeCompare(b.store.name));
  return scored.slice(0, limit).map((item) => item.store);
}
