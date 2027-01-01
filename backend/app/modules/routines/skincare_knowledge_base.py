from __future__ import annotations

# Static knowledge base: 15 skin problems → ingredients + steps

KNOWLEDGE_BASE: dict[str, dict] = {
    'HORMONAL ACNE': {
        'display_name': 'Hormonal Acne',
        'key_ingredients': [
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '0.5-2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
            {
                'inci': 'Zinc PCA',
                'common': 'Zinc',
                'concentration': '1-2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.25-0.5%',
                'frequency': '2-3x/week',
            },
            {
                'inci': 'Tea Tree Oil',
                'common': 'Tea Tree',
                'concentration': '5%',
                'frequency': 'as needed',
            },
        ],
        'avoid': [
            'coconut_oil',
            'fragrance',
            'heavy_occlusives',
            'isopropyl_myristate',
        ],
        'conflicts': [
            {
                'ingredients': ['Retinol', 'Salicylic Acid'],
                'rule': 'alternate_nights',
                'reason': 'Combined irritation, reduced efficacy',
            },
            {
                'ingredients': ['Retinol', 'Glycolic Acid'],
                'rule': 'alternate_nights',
                'reason': 'Over-exfoliation',
            },
            {
                'ingredients': ['Benzoyl Peroxide', 'Retinol'],
                'rule': 'never_same_routine',
                'reason': 'Oxidizes retinol',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Gel cleanser với Salicylic Acid 0.5%',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Niacinamide toner 5% không cồn',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Zinc PCA serum để kiểm soát dầu',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm không dầu (oil-free)',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+ không gây bít tắc lỗ chân lông',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse: dầu tẩy trang rồi gel cleanser',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'Salicylic Acid 1-2% (các tối còn lại)',
                'duration_sec': 60,
                'frequency_note': 'Xen kẽ với retinol',
            },
            {
                'order': 3,
                'category': 'treatment',
                'description': 'Retinol 0.25% (2-3 tối/tuần)',
                'duration_sec': 60,
                'frequency_note': 'Không dùng cùng tối với BHA',
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm dạng gel nhẹ để phục hồi',
                'duration_sec': 60,
            },
        ],
    },
    'BLACKHEADS': {
        'display_name': 'Blackheads',
        'key_ingredients': [
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
            {
                'inci': 'Clay',
                'common': 'Kaolin/Bentonite',
                'concentration': '',
                'frequency': '2x/week',
            },
        ],
        'avoid': ['coconut_oil', 'heavy_occlusives', 'comedogenic_oils'],
        'conflicts': [
            {
                'ingredients': ['BHA', 'AHA'],
                'rule': 'same_session_limit',
                'reason': 'Over-exfoliation',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Gel cleanser BHA 2%',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Niacinamide toner',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum kiểm soát dầu',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm oil-free',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+ không gây mụn',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'BHA 2% hoặc mặt nạ đất sét',
                'duration_sec': 60,
                'frequency_note': 'Mặt nạ đất sét 2x/tuần',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm nhẹ',
                'duration_sec': 60,
            },
        ],
    },
    'DARK SPOTS ON FACE': {
        'display_name': 'Dark Spots',
        'key_ingredients': [
            {
                'inci': 'Vitamin C',
                'common': 'L-Ascorbic Acid',
                'concentration': '10-20%',
                'frequency': 'daily AM',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5%',
                'frequency': 'daily',
            },
            {
                'inci': 'Azelaic Acid',
                'common': 'Azelaic',
                'concentration': '10-20%',
                'frequency': 'daily',
            },
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.25-0.5%',
                'frequency': 'PM',
            },
        ],
        'avoid': ['fragrance', 'essential_oils', 'harsh_scrubs'],
        'conflicts': [
            {
                'ingredients': ['Vitamin C', 'Retinol'],
                'rule': 'alternate',
                'reason': 'pH conflict',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'serum',
                'description': 'Vitamin C 15%',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'sunscreen',
                'description': 'SPF 50+ (bắt buộc để ngăn thâm đậm)',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'Niacinamide 5% hoặc Azelaic Acid',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'treatment',
                'description': 'Retinol 0.25% (3-4 tối/tuần)',
                'duration_sec': 60,
                'frequency_note': 'Không dùng cùng tối với AHA/BHA',
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm phục hồi',
                'duration_sec': 60,
            },
        ],
    },
    'DRY SKIN': {
        'display_name': 'Dry Skin',
        'key_ingredients': [
            {
                'inci': 'Hyaluronic Acid',
                'common': 'HA',
                'concentration': '1-2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Ceramide',
                'common': 'Ceramide',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Squalane',
                'common': 'Squalane',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Urea',
                'common': 'Urea',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
        ],
        'avoid': [
            'alcohol',
            'fragrance',
            'harsh_surfactants',
            'salicylic_acid_high',
        ],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dạng sữa hoặc cream',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Toner dưỡng ẩm không cồn',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Hyaluronic Acid serum',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm chứa Ceramide',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'Kem chống nắng dưỡng ẩm SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'serum',
                'description': 'Squalane oil hoặc HA serum',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm đêm dày hơn',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'occlusive',
                'description': 'Vaseline hoặc sleeping mask (tùy chọn)',
                'duration_sec': 30,
                'frequency_note': 'Khi da rất khô',
            },
        ],
    },
    'OILY SKIN': {
        'display_name': 'Oily Skin',
        'key_ingredients': [
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '0.5-2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Zinc PCA',
                'common': 'Zinc',
                'concentration': '1-2%',
                'frequency': 'daily',
            },
        ],
        'avoid': ['heavy_oils', 'petrolatum', 'silicones_heavy', 'rich_creams'],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Gel cleanser kiểm soát dầu',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Toner Niacinamide 5%',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Zinc PCA serum',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm oil-free',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'Kem chống nắng dạng gel/kem lỏng SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'BHA 1-2% hoặc retinol 0.25%',
                'duration_sec': 60,
                'frequency_note': 'Xen kẽ các tối',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm nhẹ',
                'duration_sec': 60,
            },
        ],
    },
    'DULL SKIN': {
        'display_name': 'Dull Skin',
        'key_ingredients': [
            {
                'inci': 'Vitamin C',
                'common': 'L-Ascorbic Acid',
                'concentration': '10-20%',
                'frequency': 'daily AM',
            },
            {
                'inci': 'Glycolic Acid',
                'common': 'AHA',
                'concentration': '5-10%',
                'frequency': '2-3x/week',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5%',
                'frequency': 'daily',
            },
        ],
        'avoid': ['harsh_scrubs', 'alcohol', 'dehydrating_ingredients'],
        'conflicts': [
            {
                'ingredients': ['Vitamin C', 'AHA'],
                'rule': 'alternate',
                'reason': 'pH conflict',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'serum',
                'description': 'Vitamin C 15%',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'AHA 5-10% hoặc Niacinamide',
                'duration_sec': 60,
                'frequency_note': 'AHA 2-3x/tuần',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
        ],
    },
    'LARGE PORES ON FACE': {
        'display_name': 'Large Pores',
        'key_ingredients': [
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.25-0.5%',
                'frequency': 'PM',
            },
        ],
        'avoid': ['heavy_oils', 'comedogenic_ingredients', 'rich_creams'],
        'conflicts': [
            {
                'ingredients': ['BHA', 'Retinol'],
                'rule': 'alternate_nights',
                'reason': 'Irritation',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Gel cleanser BHA 2%',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Niacinamide toner',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum se khít lỗ chân lông',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm oil-free',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'Retinol 0.25% hoặc BHA',
                'duration_sec': 60,
                'frequency_note': 'Xen kẽ các tối',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm nhẹ',
                'duration_sec': 60,
            },
        ],
    },
    'FACE REDNESS': {
        'display_name': 'Face Redness',
        'key_ingredients': [
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5%',
                'frequency': 'daily',
            },
            {
                'inci': 'Centella Asiatica',
                'common': 'Cica',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Azelaic Acid',
                'common': 'Azelaic',
                'concentration': '10%',
                'frequency': 'daily',
            },
        ],
        'avoid': [
            'fragrance',
            'alcohol',
            'essential_oils',
            'harsh_acids',
            'hot_water',
        ],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Toner Cica hoặc Niacinamide',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum làm dịu da',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'Kem chống nắng vật lý SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'Azelaic Acid 10% hoặc Cica serum',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm phục hồi',
                'duration_sec': 60,
            },
        ],
    },
    'ROUGH TEXTURE ON FACE': {
        'display_name': 'Rough Texture',
        'key_ingredients': [
            {
                'inci': 'Glycolic Acid',
                'common': 'AHA',
                'concentration': '5-10%',
                'frequency': '2-3x/week',
            },
            {
                'inci': 'Lactic Acid',
                'common': 'AHA',
                'concentration': '5-10%',
                'frequency': '2-3x/week',
            },
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.25%',
                'frequency': 'PM',
            },
        ],
        'avoid': ['harsh_scrubs', 'physical_exfoliants'],
        'conflicts': [
            {
                'ingredients': ['AHA', 'Retinol'],
                'rule': 'alternate_nights',
                'reason': 'Over-exfoliation',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Toner dưỡng ẩm',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum dưỡng ẩm sâu',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'AHA 5-10% hoặc Retinol 0.25%',
                'duration_sec': 60,
                'frequency_note': 'Xen kẽ các tối',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm phục hồi',
                'duration_sec': 60,
            },
        ],
    },
    'FOREHEAD WRINKLES': {
        'display_name': 'Forehead Wrinkles',
        'key_ingredients': [
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.25-0.5%',
                'frequency': 'PM',
            },
            {
                'inci': 'Peptides',
                'common': 'Peptides',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Hyaluronic Acid',
                'common': 'HA',
                'concentration': '1-2%',
                'frequency': 'daily',
            },
        ],
        'avoid': ['harsh_scrubs', 'dehydrating_ingredients'],
        'conflicts': [
            {
                'ingredients': ['Retinol', 'AHA'],
                'rule': 'alternate_nights',
                'reason': 'Irritation',
            },
        ],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'serum',
                'description': 'Peptide serum hoặc HA',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'Retinol 0.25-0.5%',
                'duration_sec': 60,
                'frequency_note': '3-4 tối/tuần',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm đêm',
                'duration_sec': 60,
            },
        ],
    },
    'UNDER-EYE WRINKLES': {
        'display_name': 'Under-Eye Wrinkles',
        'key_ingredients': [
            {
                'inci': 'Retinol',
                'common': 'Vitamin A',
                'concentration': '0.1-0.25%',
                'frequency': 'PM',
            },
            {
                'inci': 'Peptides',
                'common': 'Peptides',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Caffeine',
                'common': 'Caffeine',
                'concentration': '',
                'frequency': 'daily AM',
            },
        ],
        'avoid': ['fragrance', 'essential_oils', 'harsh_acids'],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Caffeine + Peptide',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+ (đừng quên vùng mắt)',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Retinol 0.1%',
                'duration_sec': 30,
                'frequency_note': '3-4 tối/tuần',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm đêm',
                'duration_sec': 60,
            },
        ],
    },
    'DARK CIRCLES ON FACE': {
        'display_name': 'Dark Circles',
        'key_ingredients': [
            {
                'inci': 'Vitamin C',
                'common': 'L-Ascorbic Acid',
                'concentration': '10-15%',
                'frequency': 'daily AM',
            },
            {
                'inci': 'Caffeine',
                'common': 'Caffeine',
                'concentration': '',
                'frequency': 'daily AM',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5%',
                'frequency': 'daily',
            },
        ],
        'avoid': ['fragrance', 'essential_oils', 'rubbing_eyes'],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Vitamin C + Caffeine',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Niacinamide serum',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+ (đừng quên vùng mắt)',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Niacinamide hoặc Retinol nhẹ',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm đêm',
                'duration_sec': 60,
            },
        ],
    },
    'EYE BAGS': {
        'display_name': 'Eye Bags',
        'key_ingredients': [
            {
                'inci': 'Caffeine',
                'common': 'Caffeine',
                'concentration': '',
                'frequency': 'daily AM',
            },
            {
                'inci': 'Peptides',
                'common': 'Peptides',
                'concentration': '',
                'frequency': 'daily',
            },
            {
                'inci': 'Hyaluronic Acid',
                'common': 'HA',
                'concentration': '1%',
                'frequency': 'daily',
            },
        ],
        'avoid': ['salt', 'alcohol', 'sleep_deprivation', 'rubbing_eyes'],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Caffeine + Peptide',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'HA serum',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'eye_cream',
                'description': 'Kem mắt Peptide + HA',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm đêm',
                'duration_sec': 60,
            },
        ],
    },
    'SEBACEOUS FILAMENTS': {
        'display_name': 'Sebaceous Filaments',
        'key_ingredients': [
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Niacinamide',
                'common': 'Vitamin B3',
                'concentration': '5-10%',
                'frequency': 'daily',
            },
            {
                'inci': 'Clay',
                'common': 'Kaolin/Bentonite',
                'concentration': '',
                'frequency': '2x/week',
            },
        ],
        'avoid': ['pore_strips', 'harsh_extraction', 'heavy_oils'],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Gel cleanser BHA 2%',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Niacinamide toner',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Serum kiểm soát dầu',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm oil-free',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Double cleanse',
                'duration_sec': 90,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'BHA 2% hoặc mặt nạ đất sét',
                'duration_sec': 60,
                'frequency_note': 'Mặt nạ 2x/tuần',
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Gel dưỡng ẩm nhẹ',
                'duration_sec': 60,
            },
        ],
    },
    'RAZOR BUMPS': {
        'display_name': 'Razor Bumps',
        'key_ingredients': [
            {
                'inci': 'Salicylic Acid',
                'common': 'BHA',
                'concentration': '2%',
                'frequency': 'daily',
            },
            {
                'inci': 'Tea Tree Oil',
                'common': 'Tea Tree',
                'concentration': '5%',
                'frequency': 'as needed',
            },
            {
                'inci': 'Aloe Vera',
                'common': 'Aloe',
                'concentration': '',
                'frequency': 'daily',
            },
        ],
        'avoid': [
            'shaving_against_grain',
            'dull_razors',
            'fragrance',
            'alcohol_aftershave',
        ],
        'conflicts': [],
        'am_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'toner',
                'description': 'Toner BHA 2% hoặc Tea Tree',
                'duration_sec': 30,
            },
            {
                'order': 3,
                'category': 'serum',
                'description': 'Aloe Vera gel',
                'duration_sec': 60,
            },
            {
                'order': 4,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm không gây kích ứng',
                'duration_sec': 60,
            },
            {
                'order': 5,
                'category': 'sunscreen',
                'description': 'SPF 30+',
                'duration_sec': 30,
            },
        ],
        'pm_steps': [
            {
                'order': 1,
                'category': 'cleanser',
                'description': 'Sữa rửa mặt dịu nhẹ',
                'duration_sec': 60,
            },
            {
                'order': 2,
                'category': 'treatment',
                'description': 'BHA 2% hoặc Tea Tree spot treatment',
                'duration_sec': 60,
            },
            {
                'order': 3,
                'category': 'moisturizer',
                'description': 'Kem dưỡng ẩm phục hồi',
                'duration_sec': 60,
            },
        ],
    },
}

# Universal conflict rules
UNIVERSAL_CONFLICTS = [
    {'ingredients': ['Retinol', 'AHA'], 'rule': 'alternate_nights'},
    {'ingredients': ['Retinol', 'Benzoyl Peroxide'], 'rule': 'never'},
    {'ingredients': ['Benzoyl Peroxide', 'Vitamin C'], 'rule': 'never'},
    {
        'ingredients': ['AHA', 'BHA'],
        'rule': 'same_session_limit',
        'max_per_week': 3,
    },
    {
        'ingredients': ['Vitamin C', 'Niacinamide'],
        'rule': 'allow',
        'note': 'Safe together when properly formulated',
    },
]


def get_kb_entry(problem: str) -> dict | None:
    return KNOWLEDGE_BASE.get(problem)


def get_all_problems() -> list[str]:
    return list(KNOWLEDGE_BASE.keys())
