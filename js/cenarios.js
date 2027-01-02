/* Cenários em 3D: onde ficam paredes, portas, chão, móveis e luzes de cada lugar. Só dados e contas, sem desenho. */
(function (raiz) {
  "use strict";
  const L = 30; // os cenários são pensados numa mesa de 30 por 30; em outro tamanho ficam no meio
  // obj: nome, coluna, linha, giro em graus, altura (casas) e tamanho. Parede de cima: giro 0. Esquerda: 90. Direita: 270. De baixo: 180.
  const C = {
    liso: { nome: "Só o chão", luz: "dia" },
    masmorra: {
      nome: "Masmorra", olha: [6, 7.5], luz: "escuro", fechado: true, tinta: "#b9bcc8", varia: ["wall_cracked", "wall_arched", "wall_archedwindow_gated"],
      chao: [["pedra", 0, 0, 30, 30], ["madeira", 18, 0, 30, 10]],
      paredes: "0 0 30 0;30 0 30 30;0 30 30 30;0 0 0 30;12 0 12 30;18 0 18 30;0 14 12 14;18 10 30 10;18 20 30 20",
      portas: "12 6;12 22;18 4;18 16;18 26;6 14",
      obj: `table_long_decorated_A 5.5 5.5 90;chair 4.5 3.9 0;chair 6.5 3.9 0;chair 4.5 7.1 180;chair 6.5 7.1 180;banner_patternA_red 3 .05 0;banner_patternA_red 9 .05 0;torch_mounted 6 .3 0 1;torch_mounted .3 10 90 1;torch_mounted 11.7 10 270 1;barrel_large 1 1 0;barrel_small 2 1.1 20;barrel_small 1 2 60;keg 1.2 12.6 90;shelves 9.5 13.7 180;crates_stacked 10.7 12.8 10;box_small 9.2 12.9 30;sword_shield .3 5 90 1.1;stool 9.5 8.5 0;candle_triple 10.6 1 0;
        pillar 4 18 0;pillar 8 18 0;pillar 4 23 0;pillar 8 23 0;c_coffin_decorated 6 27.3 90;c_coffin 1.6 20.5 0;c_coffin 1.6 25 0;candle_triple 4.3 28.6 0;candle_triple 7.8 28.6 0;candle_lit 3.6 27 0;candle_lit 8.5 27 0;c_skull 2.6 28.8 30;c_bone_A 3 22 40;c_bone_C 9.5 20 100;c_ribcage 10.6 28.6 200;torch_mounted .3 18 90 1;torch_mounted .3 23 90 1;torch_mounted 11.7 18 270 1;torch_mounted 11.7 26 270 1;banner_shield_red 6 29.95 180;c_skull_candle 10.8 15 210;rubble_half 9.5 15.2 0 0 .5;
        torch_mounted 12.3 3 90 1;torch_mounted 17.7 9 270 1;torch_mounted 12.3 14 90 1;torch_mounted 17.7 22 270 1;torch_mounted 12.3 27 90 1;banner_triple_red 15 .05 0;floor_tile_big_grate 15 6 0;barrel_small_stack 12.9 1 90;box_large 17 1 15;rubble_half 12.6 19.2 90 0 .45;c_bone_B 16.4 12 20;c_skull 13 10.3 120;pillar_decorated 15 29.5 180;candle_triple 13.6 29 0;candle_triple 16.4 29 0;floor_tile_big_spikes 15 24 0;
        bed_decorated 20 1.6 0;bed_floor 22.4 1.7 0;bed_floor 24.2 1.7 0;trunk_large_A 20 4 90;trunk_medium_A 24.3 3.4 0;table_small_decorated_B 27.5 2 0;stool 26.7 2.4 0;table_medium_decorated_A 25.5 7 0;chair 24 7 90;chair 27 7 270;torch_mounted 29.7 4 270 1;torch_mounted 22 .3 0 1;shelf_small_candles 28 9.7 180 1;barrel_large 19 9 0;box_stacked 28.7 8.6 0 0 .7;
        chest_gold 27.5 15 270;coin_stack_large 26.5 13.2 0;coin_stack_large 28.6 12.6 50;coin_stack_medium 26.6 16.6 0;coin_stack_medium 28.7 17.2 30;coin_stack_medium 25.3 14.2 80;sword_shield_gold 29.7 15 270 1.15;pillar 24 12.5 0;pillar 24 17.5 0;torch_mounted 29.7 12 270 1;torch_mounted 29.7 18 270 1;torch_mounted 22 10.3 0 1;c_skull 23 18.8 0;c_bone_A 21 12 0;c_shrine_candles 19.2 19 45;
        crates_stacked 29 29 0;box_large 27.4 29 10;box_small 28.9 27.3 40;barrel_large 26 29 0;barrel_small 25 29.2 0;keg_decorated 21 28.9 180;table_medium_broken 23 24 25;rubble_large 27 21.3 0 0 .5;torch_mounted 29.7 25 270 1;torch_mounted 22 29.7 180 1;wall_shelves 25 20 0 0 1;c_ribcage 20 21.2 40;c_bone_C 21 21.4 0;candle_lit 23.4 24.4 0 .5`,
    },
    taverna: {
      nome: "Taverna", olha: [13, 9], luz: "noite", fechado: true, tinta: "#d9b48c", varia: ["wall_window_closed", "wall_window_closed"],
      chao: [["madeira", 0, 0, 30, 30], ["pedra", 20, 0, 30, 10]],
      paredes: "0 0 30 0;30 0 30 30;0 30 30 30;0 0 0 30;20 0 20 10;20 10 30 10;0 22 10 22;10 22 10 30",
      portas: "20 6;14 30;6 22;10 26",
      obj: `table_long_tablecloth_decorated_A 14 14 90;chair 13 12.5 0;chair 15 12.5 0;chair 13 15.6 180;chair 15 15.6 180;table_medium_decorated_A 5 6 0;chair 3.4 6 90;chair 6.6 6 270;stool 5 7.6 0;table_medium_decorated_A 5 13 0;stool 3.5 13 0;stool 6.5 13 0;stool 5 11.5 0;table_medium_decorated_A 23 15 0;chair 21.5 15 90;chair 24.5 15 270;table_medium_decorated_A 24 22 0;chair 22.5 22 90;chair 25.5 22 270;stool 24 23.6 0;table_small_decorated_B 17.5 23 0;stool 16.5 23.2 0;stool 18.5 23 0;
        keg_decorated 11 1 0;keg 14 1 0;keg 16 1 0;s_balcao 11 4.2 0;s_balcao 12.2 4.2 0;s_balcao 13.4 4.2 0;s_balcao 14.6 4.2 0;s_balcao 15.8 4.2 0;bottle_A_green 10.6 4.2 0 .62;bottle_B_brown 12 4.2 0 .62;bottle_A_green 15.3 4.2 0 .62;plate_food_A 13.5 4.2 0 .62;stool 11 5.5 0;stool 13 5.5 0;stool 15 5.5 0;candle_triple 16.4 4.2 0 .62;shelves 12.5 .25 0 .3;
        s_lareira .5 9.5 90;s_tapete_c 2.4 9.5 90;torch_mounted .3 3 90 1;torch_mounted .3 16 90 1;torch_mounted 7 .3 0 1;torch_mounted 29.7 14 270 1;torch_mounted 29.7 24 270 1;torch_mounted 19.7 2 270 1;torch_mounted 12 29.7 180 1;torch_mounted 20 29.7 180 1;banner_patternA_red 3 .05 0;banner_shield_red 29.95 19 270;sword_shield .3 19 90 1.1;
        barrel_large 1.2 20.6 0;barrel_small 2.4 20.8 0;barrel_small_stack 28.6 28.9 180;crates_stacked 26.5 28.8 0;box_large 28.8 26.8 20;
        bed_decorated 1.6 24.4 90;trunk_large_A 1 26.2 90;table_small_decorated_A 1 28.8 0;candle_lit 9 29 0;bed_floor 8.9 24 0;s_tapete_c 5 26 0;torch_mounted .3 28 90 1;
        box_stacked 28.6 1.4 0 0 .8;barrel_large 21.2 1.1 0;barrel_large 22.3 1 0;box_large 24 1.1 0;keg 29 5 270;table_medium 25 5 0;plate_stack 25 4.8 0 .5;bottle_B_brown 25.3 5.3 0 .5;torch_mounted 26 .3 0 1;torch_mounted 29.7 8 270 1;crates_stacked 21.3 9 0;candle_triple 24.7 5.25 0 .5;
        s_tapete_a 14 14 0 0 2;floor_tile_grate 14 28 0;x_lustre 14 12 0;x_lustre 16 20.5 0;x_lustre 7 17 0`,
    },
    cemiterio: {
      nome: "Cemitério", olha: [15, 12], luz: "noite", bruma: 1,
      chao: [["grama", 0, 0, 30, 30]],
      cercas: "0 0 30 0;30 0 30 30;0 30 12 30;18 30 30 30;0 0 0 30",
      obj: `c_crypt 15 4.4 0;c_arch_gate 15 30 0;c_post_lantern 12.4 28.4 0;c_post_lantern 17.6 28.4 180;c_path_A 15 27.5 0;c_path_B 14.8 25.5 30;c_path_C 15.2 23.5 0;c_path_A 15 21.5 90;c_path_D 15 19.5 0;c_path_B 15.2 17.5 0;c_path_C 14.8 15.5 60;c_path_A 15 13.5 0;c_path_B 15 11.5 0;c_path_D 15 9.6 0;
        x_chao 4 12 0;c_floor_dirt_grave 4 12 0;c_gravestone 4 10.9 0;c_grave_A 8 11 0;c_gravemarker_A 11 11 5;c_grave_B 4 17 0;c_gravestone 8 17 -4;c_grave_A_destroyed 11 17 8;c_gravemarker_B 4 23 0;c_gravestone 8 23 3;c_grave_A 11.3 23 0;c_gravestone 19 11 0;c_grave_B 22.5 11 0;x_chao 26 12 0;c_floor_dirt_grave 26 12 0;c_grave_A 26 10.9 0;c_gravemarker_A 19 17 -6;c_grave_A 22.5 17 0;c_gravestone 26 17 4;c_grave_A_destroyed 19 23 0;c_gravestone 22.5 23 0;c_gravemarker_B 26 23 0;
        c_coffin 24.4 13.4 40;c_coffin_decorated 6 19.6 20;c_shrine_candles 11.5 7.6 0;c_shrine_candles 18.5 7.6 0;c_lantern_standing 13 9.2 0;c_lantern_standing 17 9.2 0;c_skull_candle 8.9 12 20;c_skull_candle 21.4 18 300;c_skull 24 20 0;c_bone_A 23.4 20.4 30;c_ribcage 5.5 13.2 0;c_bone_C 12.4 19.6 0;
        c_tree_dead_large 2.4 4 0;c_tree_dead_large_decorated 27.4 5 90;c_tree_dead_medium 2 26.6 0;c_tree_dead_small 27.6 26.6 0;c_tree_dead_medium 20.4 2.6 120;c_tree_dead_small 9 3 0;c_post_lantern 7 14.5 0;c_post_lantern 23.5 14.5 180;c_post_lantern 7 26.6 0;c_post_skull 23 27 180;c_pumpkin_orange_jackolantern 11.6 27.6 20;c_pumpkin_orange_jackolantern 18.6 26.8 -20;c_bench 12 14.6 90;c_bench 18.2 14.6 270;c_lantern_standing 12 20.6 0;c_lantern_standing 18 25 0`,
    },
    floresta: {
      nome: "Clareira na floresta", olha: [15, 16], luz: "tarde", bruma: 0.4,
      chao: [["grama", 0, 0, 30, 30]],
      obj: `s_fogueira 15 16 0;s_tronco 12.9 16.4 80;s_tronco 15.4 18.2 5;s_tronco 17.2 15.6 100;bed_floor 11.6 19.6 60;bed_floor 18.8 18.8 300;s_barraca 10.4 12.6 30;s_barraca 19.8 12.4 -35;trunk_medium_A 12 11.4 20;box_small 18.6 11 0;barrel_small 19.5 10.4 0;c_lantern_standing 12.2 13.6 0;c_lantern_standing 18 13.5 0;
        v_tree_pine_orange_large 2 2 0;v_tree_pine_yellow_large 5 1.5 40;v_tree_pine_orange_medium 8 2.5 80;v_tree_pine_orange_large 11.4 1.4 10;v_tree_pine_yellow_medium 14.6 2.4 0;v_tree_pine_orange_large 18 1.6 60;v_tree_pine_yellow_large 21.6 2 0;v_tree_pine_orange_medium 24.6 1.6 30;v_tree_pine_orange_large 28 2.4 0;v_tree_pine_yellow_large 1.6 6 0;v_tree_pine_orange_medium 4.4 5.6 90;v_tree_pine_orange_large 28.4 6.4 0;v_tree_pine_yellow_medium 25.4 5.4 0;v_tree_pine_orange_large 1.8 10.4 50;v_tree_pine_yellow_large 28.2 11 0;v_tree_pine_orange_medium 1.6 14.6 0;v_tree_pine_yellow_medium 28.6 15.6 20;v_tree_pine_orange_large 2 19 0;v_tree_pine_orange_large 28 20 0;v_tree_pine_yellow_large 1.8 23.6 0;v_tree_pine_yellow_medium 27.6 24.4 0;v_tree_pine_orange_large 2.4 28 0;v_tree_pine_orange_medium 6 27.4 0;v_tree_pine_yellow_large 9.4 28.4 0;v_tree_pine_orange_medium 21 28.2 0;v_tree_pine_orange_large 24.4 27.8 0;v_tree_pine_yellow_large 28.2 28.2 0;v_tree_pine_orange_small 5.6 8.8 0;v_tree_pine_orange_small 24 8.6 0;v_tree_pine_orange_small 5 22.6 0;v_tree_pine_orange_small 24.6 23 0;c_tree_dead_medium 6.6 16 0;
        s_pedra 7 11 0 0 1.3;s_pedra 23.6 16.6 50;s_pedra 21 22.6 100 0 1.6;s_pedra 9 23.6 200;s_pedra 15.6 7.6 30 0 1.2;s_capim 8 14 0;s_capim 13 8.6 30;s_capim 22 11.4 0;s_capim 20.4 20.2 80;s_capim 11 22.4 0;s_capim 16.6 23.6 40;s_capim 6.4 19.4 0;s_capim 24 13 0;s_capim 14 26 0;s_capim 18 6 0;s_cogumelo 7.6 12 0;s_cogumelo 23 23.6 0;s_cogumelo 12 6.4 0;c_path_A 15 29 0;c_path_B 15.2 27 30;c_path_C 14.8 25 0;c_path_D 15 23 0`,
    },
    casarao: {
      nome: "Casarão de 1920", olha: [6, 6], luz: "noite", fechado: true, tinta: "#a58f78", liso: true,
      chao: [["madeira", 0, 0, 30, 30], ["ladrilho", 12, 0, 18, 30], ["ladrilho", 20, 20, 30, 30]],
      paredes: "0 0 30 0;30 0 30 30;0 30 30 30;0 0 0 30;12 0 12 30;18 0 18 30;0 14 12 14;18 12 30 12;18 20 30 20",
      portas: "12 6;12 22;18 6;18 16;18 26;14 30",
      obj: `s_lareira 6 .5 0;s_tapete_a 6 4.6 0 0 2;m_couch_pillows 6 7.2 180;m_armchair_pillows 2.6 4.4 60;m_armchair 9.4 4.4 300;m_table_low 6 4.8 0;m_lamp_table 6.3 4.8 0 .25;s_gramofone 10.8 1.2 300;m_lamp_standing 1.1 1.3 0;s_piano 1.1 10 90;s_relogio 11.5 11 270;m_pictureframe_large_B 3 .28 0 1.1;m_pictureframe_large_A 9.4 .28 0 1.1;m_pictureframe_medium .28 6 90 1.1;m_cactus_medium_A 1 13 0;m_lamp_standing 10.9 12.9 0;m_cabinet_medium_decorated 6.5 13.4 180;
        s_estante 1.5 14.5 0;s_estante 3.7 14.5 0;s_estante 8.4 14.5 0;s_estante 10.6 14.5 0;s_estante .5 18 90;s_estante .5 20.2 90;s_estante .5 24 90;s_escrivaninha 6.4 21 0;m_chair_C 6.4 19.6 0;s_maquina 6.1 21 180 .62;m_lamp_table 6.85 20.9 0 .6;m_book_set 5.75 21 0 .74;s_tapete_c 6.4 21 0 0 1.9;m_armchair 3.2 27 50;m_lamp_standing 1.2 28.8 0;m_armchair 8.6 27.4 300;m_table_low 6 27.4 0;m_book_single 5.7 27.4 90 .34;candle_triple 6.5 27.3 0 .25;m_pictureframe_large_A 6 29.72 180 1.1;m_pictureframe_medium 11.72 18 270 1.1;
        s_tapete_b 15 5 90 0 2;s_tapete_b 15 11.2 90 0 2;s_tapete_b 15 17.4 90 0 2;s_tapete_b 15 23.6 90 0 2;s_relogio 15 .6 0;m_lamp_standing 13 .9 0;m_lamp_standing 17 .9 0;m_pictureframe_medium 12.28 10 90 1.1;m_pictureframe_large_A 17.72 12 270 1.1;s_arandela 12.28 2.4 90 1.15;s_arandela 17.72 9 270 1.15;s_arandela 12.28 15 90 1.15;s_arandela 17.72 21 270 1.15;s_arandela 12.28 26 90 1.15;m_cabinet_small_decorated 12.7 18.4 90;m_cactus_medium_A 17.3 23 0;m_cabinet_small_decorated 17.3 28.6 270;
        m_bed_double_A 24 2 0;m_cabinet_small_decorated 21.4 .9 0;m_lamp_table 26.6 .9 0 .5;m_cabinet_small_decorated 26.6 .9 0;s_tapete_c 24 5 0 0 1.5;s_armario 29.3 6 270;m_cabinet_medium_decorated 21.4 11.4 180;m_pictureframe_medium 24 .28 0 1.3;m_armchair 27.6 10.2 220;m_lamp_standing 29 11.1 0;s_arandela 18.28 9 90 1.15;
        m_table_medium_long 23.8 16 0;m_table_medium_long 25.3 16 0;m_table_medium_long 26.8 16 0;m_chair_A 23.3 14.7 0;m_chair_A 25.3 14.7 0;m_chair_A 27.3 14.7 0;m_chair_A 23.3 17.3 180;m_chair_A 25.3 17.3 180;m_chair_A 27.3 17.3 180;candle_triple 25.4 16 0 .5;candle_lit 23.4 16 0 .5;candle_lit 27.4 16 0 .5;plate_stack 24.3 15.6 0 .5 .7;m_cabinet_medium_decorated 22 12.6 0;s_arandela 29.72 14 270 1.15;s_arandela 29.72 18 270 1.15;m_pictureframe_large_B 26 12.28 0 1.1;
        s_fogao 21.4 20.8 0;m_cabinet_medium 23.6 20.6 0;m_cabinet_medium 25.6 20.6 0;plate_stack 25.3 20.6 0 .5 .8;bottle_A_green 24 20.6 0 .5;s_geladeira 29.2 21.6 270;table_medium 25 25.4 0;chair 23.6 25.4 90;chair 26.4 25.4 270;plate_food_A 25 25.4 0 .5;barrel_small 29.2 29.2 0;box_large 28 29 20;crates_stacked 20 29 0;s_arandela 29.72 25 270 1.15;s_arandela 24 29.72 180 1.15`,
    },
    hospital: {
      nome: "Hospital abandonado", olha: [6, 14], luz: "escuro", fechado: true, tinta: "#8d9b95", liso: true, fria: true,
      chao: [["ladrilho", 0, 0, 30, 30], ["concreto", 12, 0, 18, 30], ["concreto", 18, 20, 30, 30]],
      paredes: "0 0 30 0;30 0 30 30;0 30 30 30;0 0 0 30;12 0 12 30;18 0 18 30;0 10 12 10;0 20 12 20;18 10 30 10;18 20 30 20",
      portas: "12 4;12 16;12 26;18 6;18 14;18 24;14 30",
      obj: `s_leito 2.4 1.7 0;s_leito 5.4 1.7 0;s_leito 8.4 1.9 8;s_soro 3.6 1 0;s_soro 6.7 1.1 0;s_criado 1 .8 0;s_criado 7 .7 0;s_cortina 4 1.8 90;s_cortina 7 1.8 90;s_luz 5 5 90 1.9;s_cadeira_rodas 9.6 7 220;s_armario_metal .5 7 90;s_armario_metal .5 8.1 90;s_poca 8.6 4.6 0;s_entulho 2.4 8.6 0;
        s_mesa_cirurgia 6 15 90;s_foco 6 15 0;s_monitor 3.8 13.7 50;s_carrinho 8 13.4 20;s_soro 4 16.4 0;s_armario_metal 3 10.6 0;s_armario_metal 4.1 10.6 0;s_armario_metal 5.2 10.6 0;s_pia .6 15 90;s_poca 7.2 16.2 60;s_poca 5 17 200 0 .6;s_carrinho 10.6 18.6 90;s_entulho 10.8 11.2 0;
        s_arquivo .6 21.2 90;s_arquivo .6 22.1 90;s_arquivo .6 23 90;s_escrivaninha_metal 5 24 0;s_cadeira 5 22.8 0;s_computador 5 24 180 .58;s_luz 6 25 0 1.9;s_arquivo 9 20.6 0;s_arquivo 10 20.6 0;box_large 1.1 28.8 0;box_small 2.3 29 30;box_small 1.2 27.5 0;s_papel 4 26 0;s_papel 6.8 23 50;s_papel 7.6 26.4 100;s_entulho 10.6 28.6 0;
        s_luz 15 3 90 1.9;s_luz 15 11 90 1.9;s_luz 15 19 90 1.9;s_luz 15 26.4 90 1.9;s_leito 13.1 9 5;s_cadeira_rodas 16.8 17 130;s_soro 13 11.4 0;s_entulho 17 12 90;s_poca 14.6 14.4 0 0 1.4;s_papel 16 7.6 20;s_papel 13.4 20.6 80;s_banco 12.7 22.6 90;s_banco 17.3 10 270;s_carrinho 17.2 2.6 270;s_extintor 12.3 18.6 90 .8;s_entulho 13 1.2 0;s_saida 14 29.72 180 1.5;
        s_leito 20.4 1.7 0;s_leito 23.4 1.7 0;s_leito 26.6 2.1 -14;s_cortina 21.9 1.8 90;s_soro 21.6 1 0;s_criado 24.7 .7 0;s_luz 24 5 90 1.9;s_poca 27 4.4 0;s_cadeira 28.8 8.6 250;s_armario_metal 29.5 6 270;s_entulho 19.4 8.8 0;s_cortina 25 1.8 80;
        s_gaveteiro 20 10.6 0;s_gaveteiro 22 10.6 0;s_gaveteiro 24 10.6 0;s_gaveteiro 26 10.6 0;s_mesa_cirurgia 23 15.4 0;s_mesa_cirurgia 26.6 15.4 0;s_luz 24.6 14.6 90 1.9;s_pia 29.4 13 270;s_carrinho 28.8 17.6 0;s_poca 24.7 16.8 0;s_arquivo 20 19.4 180;
        s_gerador 26 26 0;s_tambor 29 21.2 0;s_tambor 28 21 0;s_tambor 29.1 22.4 0;s_cano 24 20.4 0 1.3;s_cano 29.6 26 90 1.3;crates_stacked 19.4 29 0;box_large 21 29 20;s_luz 23 24 0 1.9;s_entulho 28.8 29 0;s_armario_metal 24 29.5 180;s_tambor 22.6 21 0`,
    },
  };
  const IDS = Object.keys(C);
  const DO_VISUAL = { fantasia: "masmorra", anos20: "casarao", sombrio: "hospital" };
  const LUZES = ["", "dia", "tarde", "noite", "escuro"], NOME_LUZ = { "": "A do lugar", dia: "Dia claro", tarde: "Fim de tarde", noite: "Noite", escuro: "Escuridão" };
  // Luz de cada objeto: posição (em casas, antes de girar), cor, alcance e força. Chama: tamanho do fogo desenhado.
  const FOGO = "#ff9a40", VELA = "#ffb45c", ABAJUR = "#ffc98a", FRIA = "#bfe6e0";
  const BRILHO = {
    torch_mounted: [0, 0.42, 0.24, FOGO, 6.5, 1.5, 0.34], candle_triple: [0, 0.5, 0, VELA, 3.6, 0.7, 0.13], candle_lit: [0, 0.56, 0, VELA, 3.2, 0.6, 0.12], shelf_small_candles: [0, 0.4, 0.12, VELA, 3, 0.6, 0.1],
    c_post_lantern: [0, 1.15, 0.5, "#ffb050", 6, 1.3, 0], c_lantern_standing: [0, 0.25, 0, "#ffb050", 4, 1, 0], c_shrine_candles: [0, 0.95, 0, VELA, 4, 0.9, 0.12], c_skull_candle: [0, 0.68, 0, VELA, 3, 0.7, 0.12], c_pumpkin_orange_jackolantern: [0, 0.35, 0.3, "#ff8a2a", 3.4, 0.9, 0], c_coffin_decorated: [0, 0.6, 0, VELA, 2.4, 0.4, 0],
    m_lamp_standing: [0, 1.1, 0, ABAJUR, 5.6, 1.1, 0], m_lamp_table: [0, 0.4, 0, ABAJUR, 4, 0.9, 0], s_arandela: [0, 0.12, 0.2, ABAJUR, 5, 0.9, 0], s_lareira: [0, 0.3, 0.35, "#ff8430", 7, 1.8, 0.4], s_fogueira: [0, 0.35, 0, "#ff8a34", 9, 2.1, 0.6], s_fogao: [0, 0.3, 0.45, "#ff7a2a", 3, 0.6, 0],
    x_lustre: [0, 2.4, 0, "#ffb463", 8.5, 0.85, 0], s_luz: [0, -0.1, 0, FRIA, 7.5, 1.25, 0, 1], s_foco: [0, 1.5, 0, "#eafff6", 4.6, 1.5, 0], s_monitor: [0, 0.75, 0.15, "#6dffb0", 2.6, 0.7, 0], s_computador: [0, 0.25, 0.2, "#7fd0ff", 2.8, 0.7, 0], s_saida: [0, 0, 0.15, "#ff3a2e", 3.4, 0.9, 0],
    table_long_decorated_A: [0, 0.9, 0, VELA, 3.4, 0.5, 0], table_long_tablecloth_decorated_A: [0, 0.9, 0, VELA, 4, 0.7, 0], table_medium_decorated_A: [0, 0.9, 0, VELA, 3.4, 0.6, 0], table_small_decorated_B: [0, 1, 0, VELA, 3, 0.5, 0],
  };
  const pares = (t) => (t || "").split(";").map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s+/));
  function acaso(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // Liga os nós de 2 em 2 casas e escolhe a peça certa para cada encontro de paredes.
  function muros(linhas, portas, varia) {
    const nos = new Map(), no = (x, y) => { const k = x + "," + y; if (!nos.has(k)) nos.set(k, { x, y, l: new Set() }); return nos.get(k); };
    for (const [x0, y0, x1, y1] of linhas) { const dx = Math.sign(x1 - x0) * 2, dy = Math.sign(y1 - y0) * 2; for (let x = x0, y = y0; x !== x1 || y !== y1; x += dx, y += dy) { no(x, y).l.add(dx ? (dx > 0 ? "L" : "O") : dy > 0 ? "S" : "N"); no(x + dx, y + dy).l.add(dx ? (dx > 0 ? "O" : "L") : dy > 0 ? "N" : "S"); } }
    const vao = new Set(portas.map(([x, y]) => x + "," + y)), r = acaso(77), sai = [], batentes = [];
    for (const [k, n] of nos) {
      const t = ["N", "L", "S", "O"].filter((d) => n.l.has(d)).join("");
      if (vao.has(k) && (t === "LO" || t === "NS")) { batentes.push({ x: n.x, y: n.y, g: t === "LO" ? 0 : 90 }); continue; }
      const p = { LO: ["wall", 0], NS: ["wall", 90], SO: ["wall_corner", 0], LS: ["wall_corner", 90], NL: ["wall_corner", 180], NO: ["wall_corner", 270], LSO: ["wall_Tsplit", 0], NLS: ["wall_Tsplit", 90], NLO: ["wall_Tsplit", 180], NSO: ["wall_Tsplit", 270], NLSO: ["wall_crossing", 0], L: ["wall_endcap", 0], N: ["wall_endcap", 90], O: ["wall_endcap", 180], S: ["wall_endcap", 270] }[t];
      if (!p) continue;
      const solta = p[0] === "wall" && varia && r() < 0.34 ? varia[Math.floor(r() * varia.length)] : p[0];
      sai.push({ n: solta, x: n.x, y: n.y, g: p[1] + (solta !== "wall" && p[0] === "wall" && r() < 0.5 ? 180 : 0), t });
    }
    return { muros: sai, batentes };
  }
  const guardados = new Map();
  // Tudo que existe num lugar, já no meio de uma mesa deste tamanho. Casas em números quebrados: o meio de cada uma termina em ,5.
  function montar(id, cols = L, lins = L) {
    const k = [id, cols, lins].join(); if (guardados.has(k)) return guardados.get(k);
    const c = C[id] || C.liso, dx = Math.floor((cols - L) / 4) * 2, dy = Math.floor((lins - L) / 4) * 2, cabe = (x, y) => x >= -0.01 && y >= -0.01 && x <= cols + 0.01 && y <= lins + 0.01;
    const num = (l) => l.map(Number), { muros: ms, batentes } = muros(pares(c.paredes).map(num), pares(c.portas).map(num), c.varia);
    const r = { id: C[id] ? id : "liso", nome: c.nome, luz: c.luz, fechado: !!c.fechado, tinta: c.tinta || null, olha: c.olha ? [c.olha[0] + dx, c.olha[1] + dy] : null, bruma: c.bruma || 0, fria: !!c.fria, liso: !!c.liso, chao: [], muros: [], batentes: [], objetos: [], luzes: [] };
    for (const [t, a, b, e, f] of c.chao || []) { const q = [t, Math.max(0, a + dx), Math.max(0, b + dy), Math.min(cols, e + dx), Math.min(lins, f + dy)]; if (q[3] > q[1] && q[4] > q[2]) r.chao.push(q); }
    for (const m of ms) if (cabe(m.x + dx, m.y + dy)) r.muros.push({ ...m, x: m.x + dx, y: m.y + dy });
    for (const m of batentes) if (cabe(m.x + dx, m.y + dy)) r.batentes.push({ ...m, x: m.x + dx, y: m.y + dy });
    for (const [x0, y0, x1, y1] of pares(c.cercas).map(num)) { const q = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2), a = acaso(x0 * 7 + y1); for (let i = 0; i < q; i++) { const f = (i + 0.5) / q, x = x0 + (x1 - x0) * f + dx, y = y0 + (y1 - y0) * f + dy; if (cabe(x, y)) r.objetos.push({ n: a() < 0.16 ? "c_fence_broken" : "c_fence", x, y, g: x0 === x1 ? 90 : 0, alto: 0, s: 1, borda: true }); } }
    for (const o of pares(c.obj)) {
      const [n, x, y, g = 0, alto = 0, s = 1] = [o[0], ...num(o.slice(1))], p = { n, x: x + dx, y: y + dy, g, alto, s };
      if (!cabe(p.x, p.y)) continue;
      r.objetos.push(p);
      const b = Object.prototype.hasOwnProperty.call(BRILHO, n) ? BRILHO[n] : null;
      if (b) { const a = g * Math.PI / 180, lx = b[0] * s, lz = b[2] * s; r.luzes.push({ x: p.x + lx * Math.cos(a) + lz * Math.sin(a), y: p.y - lx * Math.sin(a) + lz * Math.cos(a), alto: alto + b[1] * s, cor: b[3], raio: b[4], forca: b[5], chama: b[6] * s, falha: !!b[7] && r.luzes.length % 3 === 1 }); }
    }
    guardados.set(k, r); return r;
  }
  // O que vale nesta mesa: o que o mestre escolheu ou, se ele não mexeu, o lugar da época dela. Mapa com imagem é sempre só o chão.
  const de = (m, visual) => (m.imagem ? "liso" : IDS.includes(m.cenario) ? m.cenario : Math.min(m.cols, m.lins) < 20 ? "liso" : DO_VISUAL[visual] || "masmorra");
  const Cenarios = { IDS, LUZES, NOME_LUZ, BRILHO, nome: (id) => C[id].nome, montar, de };
  if (typeof module === "object" && module.exports) module.exports = Cenarios; else raiz.Cenarios = Cenarios;
})(typeof window === "undefined" ? globalThis : window);
