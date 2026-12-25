-- =============================================================================
-- Cloud QR — Optional Demo Seed Data
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Creates a sample Pro restaurant: "Spice Garden Bistro" (slug: spice-garden)
-- Routes once seeded:
--   /spice-garden/menu?table=5
--   /spice-garden/kitchen
--   /spice-garden/admin
--
-- TIP: After signing up in the app, run:
--   insert into public.super_admins (user_id, email)
--   select id, email from auth.users where email = 'owner@example.com'
--   on conflict do nothing;
--
--   update public.restaurants
--   set owner_id = (select id from auth.users where email = 'admin@spicegarden.example')
--   where slug = 'spice-garden';
-- =============================================================================

insert into public.restaurants (
  name,
  slug,
  latitude,
  longitude,
  allowed_radius_meters,
  delivery_charge,
  currency_symbol,
  whatsapp_template,
  plan_type,
  subscription_active,
  subscription_end_date
)
values (
  'Spice Garden Bistro',
  'spice-garden',
  22.5726,
  88.3639,
  250,
  40.00,
  '₹',
  'Hi {name}! Thanks for dining with {restaurant}. Enjoy 15% OFF your next order this week — just show this message! 🍽️',
  'pro',
  true,
  current_date + 30
)
on conflict (slug) do nothing;

-- Seed menu items for spice-garden
with rest as (
  select id from public.restaurants where slug = 'spice-garden' limit 1
)
insert into public.menu_items (
  restaurant_id,
  name,
  category,
  price,
  description,
  image_url,
  is_available,
  is_veg,
  sort_order,
  customization_options
)
select
  rest.id,
  item.name,
  item.category,
  item.price,
  item.description,
  item.image_url,
  item.is_available,
  item.is_veg,
  item.sort_order,
  item.customization_options::jsonb
from rest
cross join (
  values
    (
      'Smoked Paneer Tikka',
      'Starters',
      290,
      'Char-grilled cottage cheese cubes marinated in hung curd, Kashmiri chili, and roasted cumin.',
      'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80',
      true,
      true,
      1,
      '{"add_ons":[{"name":"Extra Mint Chutney","price":30},{"name":"Charred Bell Peppers","price":45}],"removable_ingredients":["Onions","Capsicum","Coriander"],"spice_levels":["Mild","Medium","Hot","Extra Hot"]}'
    ),
    (
      'Crispy Chicken 65',
      'Starters',
      320,
      'Crisp South-Indian style spiced chicken bites tossed with curry leaves and green chilies.',
      'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=600&q=80',
      true,
      false,
      2,
      '{"add_ons":[{"name":"Extra Curry Leaf Temper","price":25},{"name":"Garlic Dip","price":35}],"removable_ingredients":["Green Chilies","Curry Leaves"],"spice_levels":["Medium","Hot","Extra Hot"]}'
    ),
    (
      'Butter Garlic Naan',
      'Breads',
      75,
      'Clay-oven leavened flatbread brushed with browned garlic butter and fresh cilantro.',
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80',
      true,
      true,
      3,
      '{"add_ons":[{"name":"Extra Cheese Stuffing","price":40},{"name":"Double Garlic Butter","price":20}],"removable_ingredients":["Cilantro","Garlic"],"spice_levels":["Mild"]}'
    ),
    (
      'Hyderabadi Dum Biryani',
      'Main Course',
      390,
      'Long-grain basmati rice slow-cooked with saffron, caramelized onions, and aromatic whole spices.',
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&q=80',
      true,
      false,
      4,
      '{"add_ons":[{"name":"Extra Raita","price":40},{"name":"Mirchi Ka Salan","price":45},{"name":"Boiled Egg (x2)","price":50}],"removable_ingredients":["Fried Onions","Mint Leaves"],"spice_levels":["Mild","Medium","Hot","Extra Hot"]}'
    ),
    (
      'Dal Makhani Royale',
      'Main Course',
      280,
      'Whole black lentils simmered overnight with vine tomatoes, white butter, and fresh cream.',
      'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80',
      true,
      true,
      5,
      '{"add_ons":[{"name":"Extra Cream Swirl","price":30},{"name":"Side Jeera Rice","price":120}],"removable_ingredients":["Cream","Ginger Julienne"],"spice_levels":["Mild","Medium","Hot"]}'
    ),
    (
      'Wood-Fired Margherita',
      'Pizzas',
      360,
      'Blistered sourdough crust topped with San Marzano tomato sauce, fior di latte, and basil.',
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80',
      true,
      true,
      6,
      '{"add_ons":[{"name":"Extra Mozzarella","price":60},{"name":"Jalapeños","price":35},{"name":"Fresh Truffle Oil","price":75}],"removable_ingredients":["Fresh Basil","Chili Flakes"],"spice_levels":["Mild","Medium","Hot"]}'
    ),
    (
      'Mango Lassi Cooler',
      'Beverages',
      140,
      'Thick chilled Alphonso mango yogurt smoothie finished with toasted pistachios.',
      'https://images.unsplash.com/photo-1571006682855-a8b1ef36a05d?w=600&q=80',
      true,
      true,
      7,
      '{"add_ons":[{"name":"Extra Pistachio Crunch","price":25},{"name":"Scoop of Vanilla Ice Cream","price":50}],"removable_ingredients":["Pistachios","Cardamom"],"spice_levels":["Mild"]}'
    ),
    (
      'Warm Gulab Jamun Sundae',
      'Desserts',
      190,
      'Golden cardamom-syrup dumplings served warm alongside a scoop of Madagascar vanilla gelato.',
      'https://images.unsplash.com/photo-1666190094762-25934c6b9c8f?w=600&q=80',
      true,
      true,
      8,
      '{"add_ons":[{"name":"Extra Gulab Jamun","price":65},{"name":"Roasted Almonds","price":30}],"removable_ingredients":["Almonds","Rose Petals"],"spice_levels":["Mild"]}'
    )
) as item(name, category, price, description, image_url, is_available, is_veg, sort_order, customization_options)
where not exists (
  select 1 from public.menu_items m
  where m.restaurant_id = rest.id and m.name = item.name
);
