/**
 * Full 2-floor SAR (Spatial Architectural Representation) blueprint for SchoolSync Demo/Sandbox mode.
 * Modeled after a 3-wing campus floorplan: Central Admin/Theater spine, West Secondary Wing (2 floors
 * linked by glass stairwell shaft), East Wing (Computer Lab, Grade 10/6B, attached Restroom wing),
 * and Central Courtyard with basketball court, fountain, trees, and main gate.
 */
const SANDBOX_CAMPUS_SAR = `# SchoolSync Architectural Campus Blueprint (SAR)
campus "مدرسة الآفاق النموذجية" grid 0.5 theme apple-clay

wing west-main "الجناح الغربي (ثانوي وثامن)" color #007aff
wing admin "المبنى الإداري والمسرح" color #f59e0b
wing east "الجناح الشرقي (العاشر والحاسوب)" color #10b981
wing courtyard "الساحة الرئيسية" color #06b6d4

floor f1 "الطابق الأول" y 0 height 3.4
  # --- 1. Central Administration & Auditorium Spine ---
  room rec "الاستقبال والإدارة" kind reception wing admin size 6x5 at (0, -6)
    double_door S 0
    window N 0 width 2.4
    color wall #ffffff floor #fef9c3
  room aud "المسرح المدرسي" kind auditorium wing admin size 10x5 west_of rec align start
    double_door S -2.2
    double_door S 2.2
    window N -2.4
    window N 2.4
    color wall #f8fafc floor #ede9fe
    state highlight "قاعة المسرح والأنشطة"
  room teachers "غرفة المعلمين" kind teachers wing admin size 7x5 east_of rec align start
    door S 0
    window E 0
    color wall #ffffff floor #dcfce7
  room principal "مكتب المدير" kind principal wing admin size 4.5x3.8 north_of teachers align end
    door S 0
    window N 0
    color wall #ffffff floor #eff6ff
    state highlight "الإدارة العامة"
  room counselor "المرشد والسكرتير" kind counselor wing admin size 2.5x3.8 west_of principal align end
    door S 0
    window N 0
    color wall #ffffff floor #f1f5f9
  room cor_spine "الرواق الإداري الرئيسي" kind corridor wing admin size 23x2.8 south_of aud align start
    window S 0 width 3.2
    color wall #f8fafc floor #f1f5f9

  # --- 2. West Academic Wing (connects flush to West end of Spine) ---
  room west_lobby "بهو الجناح الغربي" kind corridor wing west-main size 14.4x4.4 west_of cor_spine align start
    window N -2 width 2.6
    door S -5.5
    color wall #f8fafc floor #e0f2fe
  room west_cor "ممر الجناح الغربي" kind corridor wing west-main size 2.4x16.5 south_of west_lobby align center
    window S 0 width 1.6
    color wall #f8fafc floor #f1f5f9

  room w_l1 "الأول الثانوي أ" kind classroom wing west-main size 6x5.5 west_of west_cor align start
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #f8fafc
  room w_l2 "الأول الثانوي ب" kind classroom wing west-main size 6x5.5 south_of w_l1 align center
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #f8fafc
  room w_l3 "الثاني الثانوي أ" kind classroom wing west-main size 6x5.5 south_of w_l2 align center
    door E 0
    window W 0 width 2.2
    window S 0 width 2.2
    color wall #ffffff floor #f8fafc

  room w_r1 "الثامن أ (8A)" kind classroom class "8A" wing west-main size 6x5.5 east_of west_cor align start
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #eff6ff
    state highlight "شعبة الثامن أ النشطة"
  room w_r2 "الثامن ب" kind classroom wing west-main size 6x5.5 south_of w_r1 align center
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #f8fafc
  room w_r3 "الثاني الثانوي ب" kind classroom wing west-main size 6x5.5 south_of w_r2 align center
    door W 0
    window E 0 width 2.2
    window S 0 width 2.2
    color wall #ffffff floor #f8fafc

  # --- 3. East Wing (Computer Lab, Grade 10 / 6B, attached Restroom) ---
  room east_lobby "بهو جناح العاشر" kind corridor wing east size 14.4x4.4 east_of cor_spine align start
    window N 0 width 2.8
    color wall #f8fafc floor #dcfce7
  room restroom "دورات المياه" kind restroom wing east size 3.8x6.5 east_of east_lobby align start
    door W 0
    window E 0 width 1.5
    color wall #f8fafc floor #e0f2fe
  room east_cor "ممر الجناح الشرقي" kind corridor wing east size 2.4x16.5 south_of east_lobby align center
    window S 0 width 1.6
    color wall #f8fafc floor #f1f5f9

  room e_l1 "مختبر الحاسوب" kind lab wing east size 6x5.5 west_of east_cor align start
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #ecfeff
  room e_l2 "السادس ب (6B)" kind classroom class "6B" wing east size 6x5.5 south_of e_l1 align center
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #f0fdf4
  room e_l3 "العاشر ب" kind classroom wing east size 6x5.5 south_of e_l2 align center
    door E 0
    window W 0 width 2.2
    window S 0 width 2.2
    color wall #ffffff floor #f8fafc

  room e_r1 "العاشر أ" kind classroom wing east size 6x5.5 east_of east_cor align start
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #f8fafc
  room e_r2 "العاشر ج" kind classroom wing east size 6x5.5 south_of e_r1 align center
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #f8fafc
  room e_r3 "الأول الثانوي ج" kind classroom wing east size 6x5.5 south_of e_r2 align center
    door W 0
    window E 0 width 2.2
    window S 0 width 2.2
    color wall #ffffff floor #f8fafc

  # --- 4. Central Courtyard & School Entrance ---
  room yard "الساحة الرئيسية" kind courtyard wing courtyard size 21x15.5 south_of cor_spine gap 0.6 align center
    color wall #e2e8f0 floor #f8fafc

  # --- Ground Floor Props & Interior Furniture ---
  prop reception_desk in rec offset (0, -0.5)
  prop sofa in rec offset (-1.7, 1.2) rot 90
  prop trophy_case in rec offset (2.1, 0.8) rot -90
  prop auditorium_stage in aud offset (0, -1.2)
  prop podium in aud offset (-1.8, 0.4)
  prop conference_table in teachers offset (0, 0)
  prop lockers in teachers offset (2.6, -1.4) rot -90
  prop teacher_desk in principal offset (0, -0.7)
  prop sofa in principal offset (-1.1, 0.9) rot 90
  prop bookshelf in principal offset (1.7, -0.8) rot -90
  prop teacher_desk in counselor offset (0, -0.5)
  prop stairs in west_lobby offset (-4.6, 0) rot 90
  prop water_cooler in east_lobby offset (4.5, -1.5)
  prop lab_bench in e_l1 offset (0, -0.8)
  prop lab_bench in e_l1 offset (0, 1.1)
  prop wall_tv in e_l1 offset (0, -2.5)
  prop desk_cluster in w_r1 offset (0, 0.4)
  prop whiteboard in w_r1 offset (0, -2.4)
  prop teacher_desk in w_r1 offset (1.8, -1.5)
  prop desk_cluster in w_l1 offset (0, 0.4)
  prop whiteboard in w_l1 offset (0, -2.4)
  prop desk_cluster in e_l2 offset (0, 0.4)
  prop whiteboard in e_l2 offset (0, -2.4)
  prop teacher_desk in e_l2 offset (-1.8, -1.5)
  prop desk_cluster in e_r1 offset (0, 0.4)
  prop fountain in yard offset (0, -1.2) scale 0.85
  prop flagpole in yard offset (0, -5.4)
  prop basketball_hoop in yard offset (0, 6.2) rot 180
  prop pergola in yard offset (-6.4, -2.2) scale 0.9
  prop bench in yard offset (-6.4, -2.2) rot 90
  prop bench in yard offset (6.4, -2.2) rot -90
  prop tree_round in yard offset (-7.2, 4.2) scale 0.95
  prop tree_round in yard offset (7.2, 4.2) scale 0.95
  prop tree_cypress in yard offset (-4.5, -5.5)
  prop tree_cypress in yard offset (4.5, -5.5)
  prop gate in yard offset (0, 9.2)

floor f2 "الطابق الثاني — قسم التاسع والثامن" y 3.4 height 3.4
  room f2_lobby "بهو الطابق الثاني" kind corridor wing west-main size 14.4x4.4 at (-20.2, -1.3)
    window N 0 width 2.8
    color wall #f8fafc floor #e0f2fe
  room f2_cor "ممر قسم التاسع والثامن" kind corridor wing west-main size 2.4x16.5 south_of f2_lobby align center
    window S 0 width 1.6
    color wall #f8fafc floor #f1f5f9

  room f2_l1 "التاسع أ" kind classroom wing west-main size 6x5.5 west_of f2_cor align start
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #f8fafc
  room f2_l2 "التاسع ب" kind classroom wing west-main size 6x5.5 south_of f2_l1 align center
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #f8fafc
  room f2_l3 "مختبر العلوم" kind lab wing west-main size 6x5.5 south_of f2_l2 align center
    door E 0
    window W 0 width 2.2
    color wall #ffffff floor #ecfeff

  room f2_r1 "التاسع ج" kind classroom wing west-main size 6x5.5 east_of f2_cor align start
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #f8fafc
  room f2_r2 "الثامن ج" kind classroom wing west-main size 6x5.5 south_of f2_r1 align center
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #f8fafc
  room f2_r3 "المكتبة المدرسية" kind library wing west-main size 6x5.5 south_of f2_r2 align center
    door W 0
    window E 0 width 2.2
    color wall #ffffff floor #fefce8

  prop stairs in f2_lobby offset (-4.6, 0) rot 90
  prop desk_cluster in f2_l1 offset (0, 0.4)
  prop whiteboard in f2_l1 offset (0, -2.4)
  prop science_table in f2_l3 offset (0, 0.2)
  prop bookshelf in f2_r3 offset (1.4, -0.8) rot -90
  prop bookshelf in f2_r3 offset (1.4, 1.0) rot -90
  prop desk_cluster in f2_r1 offset (0, 0.4)
`;

module.exports = { SANDBOX_CAMPUS_SAR };
