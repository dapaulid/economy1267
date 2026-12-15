DECLARE SUB Bauen (SPEED, a$, d, e)
DECLARE SUB Start (SPEED)
DECLARE SUB Feld ()
DECLARE SUB Rahmen ()
         
        CLEAR : LOCATE , , 0: VIEW PRINT 1 TO 25: CLS : SCREEN 0: REM $STATIC
        CALL Start(SPEED): CALL Rahmen: CALL Feld
        DIM heldh1(0 TO 20) AS INTEGER: DIM heldl1(0 TO 80) AS INTEGER: DIM heldh2(0 TO 20) AS INTEGER: DIM heldl2(0 TO 80) AS INTEGER: DIM last1$(0 TO 20)
        DIM last2$(0 TO 20): DIM last$(0 TO 20): DIM h1(0 TO 20) AS INTEGER: DIM l1(0 TO 80) AS INTEGER: DIM h2(0 TO 20) AS INTEGER: DIM l2(0 TO 80) AS INTEGER
        'DIM a AS INTEGER: DIM b AS LONG: DIM c AS INTEGER: DIM d AS INTEGER: DIM e AS INTEGER: DIM s1 AS LONG: DIM s2 AS LONG
        a$ = "": b$ = "": c$ = "": a = 0: b = 0: c = 0: d = 0: e = 0: h = 0: l = 0: s1 = 0: s2 = 0
        heldh1 = 2: heldl1 = 2: heldh2 = 19: heldl2 = 79: last1$ = "(Nichts)": last2$ = "(Nichts)": last$ = "(Nichts)": h1 = heldh1 - 1: l1 = heldl1: h2 = heldh2 - 1: l2 = heldl2
        GOSUB anzeige: COLOR , 10: LOCATE heldh1, heldl2: PRINT CHR$(32): LOCATE heldh2, heldl2: PRINT CHR$(32)
s:      DO: IF PLAYER = 1 THEN h1 = h: l1 = l ELSE h2 = h: l2 = l
        COLOR 1, 10: LOCATE heldh1, heldl1: PRINT CHR$(2)
        COLOR 4, 10: LOCATE heldh2, heldl2: PRINT CHR$(2)
        DO: a$ = INKEY$
        IF spez1 <> 0 THEN s1 = s1 + 1: IF s1 = FIX(SPEED / 5) THEN PLAYER = 1: ON spez1 GOSUB schlag, wasser: s1 = 0
        IF spez2 <> 0 THEN s2 = s2 + 1: IF s2 = FIX(SPEED / 5) THEN PLAYER = 4: ON spez2 GOSUB schlag, wasser: s2 = 0
        LOOP WHILE a$ = ""
        IF a$ = CHR$(27) THEN COLOR 15, 0: END
        IF spez1 = 0 THEN GOSUB SPIELER1
        IF spez2 = 0 THEN GOSUB SPIELER2
        LOOP

SPIELER1:

        PLAYER = 1: SELECT CASE a$

        CASE CHR$(0) + "H": h = heldh1 - 1: l = heldl1
                        GOSUB check
                        IF torh1 = heldh1 AND torl1 = heldl1 THEN COLOR 1, 10: LOCATE heldh1, heldl1: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh1, heldl1: PRINT CHR$(32)
                        heldh1 = heldh1 - 1
                        h1 = heldh1 - 1: l1 = heldl1

        CASE CHR$(0) + "P": h = heldh1 + 1: l = heldl1
                        GOSUB check
                        IF torh1 = heldh1 AND torl1 = heldl1 THEN COLOR 1, 10: LOCATE heldh1, heldl1: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh1, heldl1: PRINT CHR$(32)
                        heldh1 = heldh1 + 1
                        h1 = heldh1 + 1: l1 = heldl1

        CASE CHR$(0) + "K": h = heldh1: l = heldl1 - 1
                        GOSUB check
                        IF torl1 = heldl1 AND torh1 = heldh1 THEN COLOR 1, 10: LOCATE heldh1, heldl1: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh1, heldl1: PRINT CHR$(32)
                        heldl1 = heldl1 - 1
                        h1 = heldh1: l1 = heldl1 - 1

        CASE CHR$(0) + "M": h = heldh1: l = heldl1 + 1
                        GOSUB check
                        IF torl1 = heldl1 AND torh1 = heldh1 THEN COLOR 1, 10: LOCATE heldh1, heldl1: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh1, heldl1: PRINT CHR$(32)
                        heldl1 = heldl1 + 1
                        h1 = heldh1: l1 = heldl1 + 1

        CASE CHR$(32): GOSUB aktion: CASE "0": GOSUB abstellen

        CASE "1":

                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 3 TO heldh1 - 1: FOR b = heldl1 - 3 TO heldl1 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF

        CASE "2":

                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldl1 - 4 TO heldl1 + 4
                  IF a < 2 OR a > 79 OR heldh - 5 < 1 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh1 - 5, a) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT a: IF SCREEN(heldh1 - 4, heldl1 - 4) <> 32 OR SCREEN(heldh1 - 4, heldl1 + 4) < 2 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh1 - 3, heldl1 - 4) <> 32 OR SCREEN(heldh1 - 3, heldl1 + 4) < 2 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh1 - 2, heldl1 - 4) <> 32 OR SCREEN(heldh1 - 2, heldl1 + 4) < 2 THEN SOUND 100, .1: RETURN
                  FOR a = heldl1 - 4 TO heldl1 + 4
                  IF a < 2 OR a > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh1 - 1, a) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 5: bs1 = 10: b1$ = a$
                  END IF

        CASE "3":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 4 TO heldh1 - 1: FOR b = heldl1 - 2 TO heldl1 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 10: b1$ = a$
                  END IF

        CASE "4":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 4 TO heldh1 - 1: FOR b = heldl1 - 2 TO heldl1 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF

        CASE "5":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  IF heldh1 - 4 < 1 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh1 - 4, heldl1 + 2) <> 32 THEN SOUND 100, .1: RETURN
                  FOR a = heldh1 - 3 TO heldh1 - 1: FOR b = heldl1 - 3 TO heldl1 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF

        CASE "6":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 3 TO heldh1 - 1: FOR b = heldl1 - 2 TO heldl1 + 2
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF
                  
        CASE "7":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 4 TO heldh1 - 1: FOR b = heldl1 - 3 TO heldl1 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF

        CASE "8":
                  IF bh1 = 0 AND bs1 = 0 THEN
                  FOR a = heldh1 - 3 TO heldh1 - 1: FOR b = heldl1 - 3 TO heldl1 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 1, 10: LOCATE heldh1 - 1, heldl1: PRINT CHR$(158)
                  bh1 = 10: bs1 = 5: b1$ = a$
                  END IF


        END SELECT: RETURN

SPIELER2:

        PLAYER = 4: SELECT CASE a$

        CASE "e": h = heldh2 - 1: l = heldl2
                  GOSUB check
                  IF torh2 = heldh2 AND torl2 = heldl2 THEN COLOR 4, 10: LOCATE heldh2, heldl2: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh2, heldl2: PRINT CHR$(32)
                  heldh2 = heldh2 - 1
                  h2 = heldh2 - 1: l2 = heldl2

        CASE "d": h = heldh2 + 1: l = heldl2
                  GOSUB check
                  IF torh2 = heldh2 AND torl2 = heldl2 THEN COLOR 4, 10: LOCATE heldh2, heldl2: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh2, heldl2: PRINT CHR$(32)
                  heldh2 = heldh2 + 1
                  h2 = heldh2 + 1: l2 = heldl2

        CASE "s": h = heldh2: l = heldl2 - 1
                  GOSUB check
                  IF torl2 = heldl2 AND torh2 = heldh2 THEN COLOR 4, 10: LOCATE heldh2, heldl2: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh2, heldl2: PRINT CHR$(32)
                  heldl2 = heldl2 - 1
                  h2 = heldh2: l2 = heldl2 - 1

        CASE "f": h = heldh2: l = heldl2 + 1
                  GOSUB check
                  IF torl2 = heldl2 AND torh2 = heldh2 THEN COLOR 4, 10: LOCATE heldh2, heldl2: PRINT CHR$(8) ELSE COLOR 0, 10: LOCATE heldh2, heldl2: PRINT CHR$(32)
                  heldl2 = heldl2 + 1
                  h2 = heldh2: l2 = heldl2 + 1

        CASE "w": GOSUB aktion: CASE "r": GOSUB abstellen

        CASE CHR$(0) + ";":

                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 3 TO heldh2 - 1: FOR b = heldl2 - 3 TO heldl2 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 5: b2$ = a$
                  END IF

        CASE CHR$(0) + "<":

                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldl2 - 4 TO heldl2 + 4
                  IF a < 2 OR a > 79 OR heldh1 - 5 < 1 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh2 - 5, a) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT a: IF SCREEN(heldh2 - 4, heldl2 - 4) <> 32 OR SCREEN(heldh2 - 4, heldl2 + 4) < 2 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh2 - 3, heldl2 - 4) <> 32 OR SCREEN(heldh2 - 3, heldl2 + 4) < 2 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh2 - 2, heldl2 - 4) <> 32 OR SCREEN(heldh2 - 2, heldl2 + 4) < 2 THEN SOUND 100, .1: RETURN
                  FOR a = heldl2 - 4 TO heldl2 + 4
                  IF a < 2 OR a > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh2 - 1, a) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 5: bs2 = 10: b2$ = a$
                  END IF

        CASE CHR$(0) + "=":
                 
                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 4 TO heldh2 - 1: FOR b = heldl2 - 2 TO heldl2 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 10: b2$ = a$
                  END IF

        CASE CHR$(0) + ">":
                
                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 4 TO heldh2 - 1: FOR b = heldl2 - 2 TO heldl2 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 5: b2$ = a$
                  END IF

        CASE CHR$(0) + "?":

                  IF bh2 = 0 AND bs2 = 0 THEN
                  IF heldh2 - 4 < 1 THEN SOUND 100, .1: RETURN
                  IF SCREEN(heldh2 - 4, heldl2 + 2) <> 32 THEN SOUND 100, .1: RETURN
                  FOR a = heldh2 - 3 TO heldh2 - 1: FOR b = heldl2 - 3 TO heldl2 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 5: b1$ = a$
                  END IF

        CASE CHR$(0) + CHR$(64):
       
                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 3 TO heldh2 - 1: FOR b = heldl2 - 2 TO heldl2 + 2
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 1: bs2 = 1: b2$ = a$
                  END IF

        CASE CHR$(0) + "A"
      
                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 4 TO heldh2 - 1: FOR b = heldl2 - 3 TO heldl2 + 5
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 5: b2$ = a$
                  END IF

        CASE CHR$(0) + "B"
     
                  IF bh2 = 0 AND bs2 = 0 THEN
                  FOR a = heldh2 - 3 TO heldh2 - 1: FOR b = heldl2 - 3 TO heldl2 + 3
                  IF a < 2 OR a > 19 OR b < 2 OR b > 79 THEN SOUND 100, .1: RETURN
                  IF SCREEN(a, b) <> 32 THEN SOUND 100, 1: RETURN
                  NEXT b: NEXT a: SOUND 200, .5
                  COLOR 4, 10: LOCATE heldh2 - 1, heldl2: PRINT CHR$(158)
                  bh2 = 10: bs2 = 5: b2$ = a$
                  END IF

                                                                                                                                                                                                                                                                                                                                                                                 
        END SELECT: RETURN

check:

        IF PLAYER = 1 THEN last$ = last1$ ELSE last$ = last2$
        SELECT CASE SCREEN(h, l)
        CASE 32:
        CASE 4:
                IF last$ = "(Nichts)" THEN
                                           SELECT CASE SCREEN(h, l, 1)
                                           CASE 46: last$ = "Gold"
                                           CASE 36: last$ = "Eisen"
                                           END SELECT: GOSUB anzeige
                ELSE
                GOTO s
                END IF

        CASE 19: IF last$ = "(Nichts)" THEN last$ = "Holz": GOSUB anzeige ELSE GOTO s
        CASE 194: IF last$ = "(Nichts)" THEN last$ = "Picke": GOSUB anzeige ELSE GOTO s
        CASE 2: IF SCREEN(h, l, 1) = 44 AND last$ = "(Nichts)" THEN last$ = "Schwein": GOSUB anzeige ELSE GOTO s
        CASE 254: IF last$ = "(Nichts)" THEN last$ = "Stein": GOSUB anzeige ELSE GOTO s
        CASE 159: IF last$ = "(Nichts)" THEN last$ = "Brechstange": GOSUB anzeige ELSE GOTO s
        CASE 99: IF last$ = "(Nichts)" THEN last$ = "Wurst": GOSUB anzeige ELSE GOTO s
        CASE 173: IF last$ = "(Nichts)" THEN last$ = "Wasser": GOSUB anzeige ELSE GOTO s
        CASE 35: IF last$ = "(Nichts)" THEN last$ = "Weizen": GOSUB anzeige ELSE GOTO s

        CASE 119:
                  IF SCREEN(h - 1, l + 1, 1) = PLAYER AND last$ = "Wurst" THEN
                  LOCATE h + 1, l: PRINT CHR$(32); : FOR b = 1 TO SPEED * 3: NEXT b
                  COLOR 15, PLAYER: LOCATE h - 1, l + 1: PRINT CHR$(43): IF PLAYER = 1 THEN haus1 = haus1 + 1 ELSE haus2 = haus2 + 1
                  DO: LOOP UNTIL INKEY$ = "": last$ = "(Nichts)": GOSUB anzeige: GOTO s
                  ELSE
                  GOTO s
                  END IF

        CASE 112:

                 IF last$ = "Holz" THEN
                 LOCATE h + 1, l: PRINT CHR$(32): FOR b = 1 TO SPEED * 3: NEXT b: last$ = "Picke"
                 DO: LOOP UNTIL INKEY$ = "": GOSUB anzeige: GOTO s
                 ELSE
                 GOTO s
                 END IF
                
        CASE 83:
                 IF last$ = "Eisen" THEN
                 LOCATE h + 1, l: PRINT CHR$(32): FOR b = 1 TO SPEED * 3: NEXT b: last$ = "Brechstange"
                 DO: LOOP UNTIL INKEY$ = "": GOSUB anzeige: GOTO s
                 ELSE
                 GOTO s
                 END IF

        CASE 8: IF PLAYER = 1 THEN IF SCREEN(h, l, 1) = 33 THEN torh1 = h: torl1 = l ELSE GOTO s
                IF PLAYER = 4 THEN IF SCREEN(h, l, 1) = 36 THEN torh2 = h: torl2 = l ELSE GOTO s

        CASE 118:
                 IF last$ = "Gold" THEN
                 LOCATE h + 1, l: PRINT CHR$(32); : FOR b = 1 TO SPEED * 3: NEXT b
                 FOR a = h - 2 TO h - 1: FOR b = l + 2 TO l + 5
                 IF SCREEN(a, b) = 32 THEN LOCATE a, b: COLOR 10, 10: PRINT CHR$(6)
                 NEXT b: NEXT a
                 DO: LOOP UNTIL INKEY$ = "": last$ = "(Nichts)": GOSUB anzeige: GOTO s
                 ELSE
                 GOTO s
                 END IF

        CASE 102:
                  IF last$ = "Wasser" THEN
                  LOCATE h + 1, l: PRINT CHR$(32): FOR b = 1 TO SPEED * 3: NEXT b
                  FOR a = h - 2 TO h - 1: FOR b = l + 2 TO l + 5
                  COLOR 14, 10: LOCATE a, b: c = SCREEN(a, b)
                  IF c = 32 THEN PRINT CHR$(176) ELSE IF c = 176 THEN PRINT CHR$(177) ELSE IF c = 177 THEN PRINT CHR$(178)
                  NEXT b: NEXT a: DO: LOOP UNTIL INKEY$ = "": last$ = "(Nichts)": GOSUB anzeige: GOTO s
                  ELSE
                  GOTO s
                  END IF

        CASE 115:
                  IF last$ = "Weizen" THEN
                  LOCATE h + 1, l: PRINT CHR$(32): FOR b = 1 TO SPEED * 3: NEXT b
                  FOR a = h - 2 TO h - 1: FOR b = l + 2 TO l + 5
                  COLOR 14, 10: LOCATE a, b: c = SCREEN(a, b)
                  IF c = 32 THEN COLOR 12, 10: PRINT CHR$(2): DO: LOOP UNTIL INKEY$ = "": last$ = "(Nichts)": GOSUB anzeige: GOTO s
                  NEXT b: NEXT a: DO: LOOP UNTIL INKEY$ = ""
                  ELSE
                  GOTO s
                  END IF

        CASE 109:
                  IF last$ = "Schwein" THEN
                  LOCATE h + 1, l: PRINT CHR$(32): FOR b = 1 TO SPEED * 3: NEXT b
                  last$ = "Wurst": GOSUB anzeige: DO: LOOP UNTIL INKEY$ = "": GOTO s
                  ELSE
                  GOTO s
                  END IF

        CASE ELSE: GOTO s
        END SELECT: RETURN

anzeige:
           
        IF PLAYER = 1 THEN last1$ = last$ ELSE last2$ = last$
        COLOR 8, 0: IF PLAYER = 1 THEN LOCATE 23, 12 ELSE LOCATE 23, 52
        PRINT SPACE$(11): LOCATE 23, 12: PRINT last1$: LOCATE 23, 52: PRINT last2$
        RETURN

aktion:

        IF PLAYER = 1 THEN IF spez2 <> 0 AND h1 = h2 AND l1 = l2 THEN RETURN
        IF PLAYER = 2 THEN IF spez1 <> 0 AND h2 = h1 AND l2 = l1 THEN RETURN

        IF PLAYER = 1 THEN h = h1: l = l1: a = heldh1: b = heldl1 ELSE a = heldh2: b = heldl2: h = h2: l = l2
        IF h = a - 1 AND l = b - 1 OR h = a + 1 AND l = b + 1 THEN a$ = CHR$(92)
        IF l = b - 1 AND h = a - 1 OR l = b + 1 AND h = a + 1 THEN a$ = CHR$(47)
        IF h = a AND l = b - 1 OR l = b + 1 THEN a$ = CHR$(196)
        IF l = b AND h = a - 1 OR h = a + 1 THEN a$ = CHR$(179)
        IF PLAYER = 1 THEN d1 = SCREEN(h, l): c1 = SCREEN(h, l, 1) - 32: a1$ = a$ ELSE a2$ = a$: d2 = SCREEN(h, l): c2 = SCREEN(h, l, 1) - 32
        SELECT CASE SCREEN(h, l)

        CASE 178: IF PLAYER = 1 THEN spez1 = 1 ELSE spez2 = 1
                  GOSUB schlag: GOTO s

        CASE 8: IF PLAYER = 1 THEN IF last1$ = "Brechstange" THEN FOR a = 50 TO 200 STEP 20: SOUND a, .5: NEXT a: COLOR , 10: LOCATE h, l: PRINT CHR$(32): last$ = "(Nichts)": GOSUB anzeige
                IF PLAYER = 4 THEN IF last2$ = "Brechstange" THEN FOR a = 50 TO 200 STEP 20: SOUND a, .5: NEXT a: COLOR , 10: LOCATE h, l: PRINT CHR$(32): last$ = "(Nichts)": GOSUB anzeige
                GOTO s

        CASE 6: IF PLAYER = 1 THEN spez1 = 1 ELSE spez2 = 1
                GOSUB schlag: GOTO s
       
        CASE 219, 223, 220:
                            IF SCREEN(h, l, 1) = 40 THEN
                            IF PLAYER = 1 THEN spez1 = 1 ELSE spez2 = 1
                            GOSUB schlag: GOTO s
                            ELSEIF SCREEN(h, l, 1) = 38 THEN
                            IF PLAYER = 1 THEN IF last1$ = "Picke" THEN spez1 = 1: GOSUB schlag: last1$ = "(Nichts)": GOTO s
                            IF PLAYER = 4 THEN IF last2$ = "Picke" THEN spez2 = 1: GOSUB schlag: last2$ = "(Nichts)": GOTO s
                            GOTO s
                            ELSEIF SCREEN(h, l, 1) = 33 THEN
                            IF PLAYER = 1 AND last1$ = "(Nichts)" THEN spez1 = 2: GOSUB wasser ELSE IF PLAYER = 4 AND last2$ = "(Nichts)" THEN spez2 = 2: GOSUB wasser
                            GOTO s
                            END IF
        CASE 158:
                  IF PLAYER = 1 AND SCREEN(h, l, 1) - 32 = PLAYER THEN
                  IF bh1 > 0 AND last1$ = "Holz" THEN SOUND 200, .5: bh1 = bh1 - 1: last$ = "(Nichts)"
                  IF bs1 > 0 AND last1$ = "Stein" THEN SOUND 200, .5: bs1 = bs1 - 1: last$ = "(Nichts)"
                  GOSUB anzeige
                  IF bs1 = 0 AND bh1 = 0 THEN
                  COLOR , 10: LOCATE heldh1, heldl1: PRINT CHR$(32)
                  heldh1 = h + 1: heldl1 = l
                  d = heldh1: e = heldl1: a$ = b1$: CALL Bauen(SPEED, a$, d, e)
                  END IF
                  ELSEIF PLAYER = 4 AND SCREEN(h, l, 1) - 32 = PLAYER THEN
                  IF bh2 > 0 AND last2$ = "Holz" THEN SOUND 200, .5: bh2 = bh2 - 1: last$ = "(Nichts)"
                  IF bs2 > 0 AND last2$ = "Stein" THEN SOUND 200, .5: bs2 = bs2 - 1: last$ = "(Nichts)"
                  GOSUB anzeige
                  IF bs2 = 0 AND bh2 = 0 THEN
                  COLOR , 10: LOCATE heldh2, heldl2: PRINT CHR$(32)
                  heldh2 = h + 1: heldl2 = l
                  d = heldh2: e = heldl2: b$ = b2$: CALL Bauen(SPEED, b$, d, e)
                  END IF
                  END IF

        END SELECT: RETURN

schlag:

        IF PLAYER = 1 THEN t = t1: h = h1: l = l1: c = c1: d = d1: b$ = a1$ ELSE c = c2: d = d2: h = h2: l = l2: b$ = a2$: t = t2
        t = t + 1
        IF t / 2 <> FIX(t / 2) THEN
        SOUND 200, .5: COLOR 8, 10: LOCATE h, l: PRINT b$
        ELSE
        COLOR c: LOCATE h, l: PRINT CHR$(d)
        IF t = 20 THEN LOCATE h, l: SELECT CASE d
                                       CASE 178: COLOR 14, 10: PRINT CHR$(35)
                                       CASE 6: COLOR 6, 10: PRINT CHR$(19)
                                       CASE 219, 223, 220: SELECT CASE SCREEN(h, l, 1)
                                                           CASE 40: COLOR 8, 10: PRINT CHR$(254)
                                                           CASE 38: a = INT(RND * 4) + 1
                                                                    IF a = 1 THEN COLOR 4, 10: PRINT CHR$(4) ELSE IF a = 2 THEN COLOR 14, 10: PRINT CHR$(4)
                                                                    IF a = 3 THEN COLOR 8, 10: PRINT CHR$(254) ELSE IF a = 4 THEN COLOR 0, 10: PRINT CHR$(32)
                                                                    END SELECT
                                       END SELECT: t = 0: IF PLAYER = 1 THEN spez1 = 0 ELSE spez2 = 0

        END IF: IF PLAYER = 1 THEN t1 = t ELSE t2 = t
        RETURN
                       
wasser:

        IF PLAYER = 1 THEN t1 = t1 + 1: t = t1 ELSE t2 = t2 + 1: t = t2
        FOR a = 500 TO 1000 STEP 50: SOUND a, .1: NEXT a
        IF t = 10 THEN last$ = "Wasser": IF PLAYER = 1 THEN t1 = 0: spez1 = 0: GOSUB anzeige ELSE t2 = 0: spez2 = 0: GOSUB anzeige
        RETURN

abstellen:

        IF PLAYER = 1 THEN a = heldh1: b = heldl1: last$ = last1$ ELSE last$ = last2$: a = heldh2: b = heldl2
        IF last$ <> "(Nichts)" THEN
        FOR c = -1 TO 1: FOR d = -1 TO 1
        IF SCREEN(a + c, b + d) = 32 THEN
        SOUND 200, .1: LOCATE a + c, b + d
        SELECT CASE last$
        CASE "Holz": COLOR 6, 10: PRINT CHR$(19): CASE "Stein": COLOR 8, 10: PRINT CHR$(254)
        CASE "Eisen": COLOR 4, 10: PRINT CHR$(4): CASE "Gold": COLOR 14, 10: PRINT CHR$(4)
        CASE "Brechstange": COLOR 8, 10: PRINT CHR$(159): CASE "Wasser": COLOR 1, 10: PRINT CHR$(173)
        CASE "Weizen": COLOR 14, 10: PRINT CHR$(35): CASE "Schwein": COLOR 12, 10: PRINT CHR$(2)
        CASE "Wurst": COLOR 6, 10: PRINT CHR$(99): CASE "Picke": COLOR 8, 10: PRINT CHR$(194)
        END SELECT: last$ = "(Nichts)": GOSUB anzeige
        END IF: NEXT d: NEXT c
        END IF: RETURN

SUB Bauen (SPEED, b$, d, e)


        SELECT CASE b$
        CASE CHR$(0) + ";", "1": LOCATE d - 1, e - 3: COLOR 8, 6: PRINT "»ÕÕ ÕÕÕ"
                                 COLOR 0, 0: LOCATE d - 1, e: PRINT CHR$(83): GOSUB bau
                                 LOCATE d - 2, e - 3: COLOR 8, 6: PRINT CHR$(186);
                                 COLOR 7, 6: PRINT "€€ü€€€": GOSUB bau
                                 LOCATE d - 3, e - 3: COLOR 8, 6: PRINT CHR$(186);
                                 COLOR 7, 0: PRINT "€€€€ﬂ€": GOSUB bau: GOTO z

        CASE CHR$(0) + "<", "2": LOCATE d - 1, e - 4: COLOR 8, 10: PRINT "»ÕÕÕ ÕÕÕº"
                                 LOCATE d - 1, e: IF b$ = "2" THEN COLOR 1 ELSE COLOR 4
                                 PRINT CHR$(8): GOSUB bau: COLOR 8, 10
                                 LOCATE d - 2, e - 4: PRINT CHR$(186): LOCATE d - 2, e + 4: PRINT CHR$(186): GOSUB bau
                                 LOCATE d - 3, e - 4: PRINT CHR$(186): LOCATE d - 3, e + 4: PRINT CHR$(186): GOSUB bau
                                 LOCATE d - 4, e - 4: PRINT CHR$(186): LOCATE d - 4, e + 4: PRINT CHR$(186): GOSUB bau
                                 LOCATE d - 5, e - 4: PRINT "…ÕÕÕÕÕÕÕª": GOSUB bau: GOTO z

        CASE CHR$(0) + "=", "3": LOCATE d - 1, e - 2: COLOR 6, 15: PRINT "»Õ Õ"; : COLOR 6, 10: PRINT "Õ Õº"
                                 LOCATE d - 1, e: COLOR 0, 0: PRINT CHR$(102): GOSUB bau
                                 LOCATE d - 2, e - 2: COLOR 6, 15: PRINT CHR$(186); : COLOR 4: PRINT "€€€"; : COLOR 6, 10: PRINT "   ∫": GOSUB bau
                                 LOCATE d - 3, e - 2: COLOR 6, 15: PRINT CHR$(186); : COLOR 4: PRINT "€€€"; : COLOR 6, 10: PRINT "   ∫": GOSUB bau
                                 LOCATE d - 4, e - 2: COLOR 6, 15: PRINT CHR$(186); : COLOR 4: PRINT "€€€"; : COLOR 6, 10: PRINT "ÕÕÕª": GOSUB bau: GOTO z

        CASE CHR$(0) + ">", "4": LOCATE d - 1, e - 2: COLOR 8, 15: PRINT "»Õ Õ"; : COLOR 6, 10: PRINT "Õ Õº": LOCATE d - 1, e: COLOR 0, 0: PRINT CHR$(115): GOSUB bau
                                 LOCATE d - 2, e - 2: COLOR 8, 15: PRINT CHR$(186); : COLOR 4: PRINT "€€€"; : COLOR 6, 10: PRINT "   ∫": GOSUB bau
                                 LOCATE d - 3, e - 2: COLOR 8, 15: PRINT CHR$(186); : COLOR 4: PRINT "€€€"; : COLOR 6, 10: PRINT "   ∫": GOSUB bau
                                 LOCATE d - 4, e - 2: COLOR 8, 15: PRINT CHR$(186); : COLOR 4, 0: PRINT "€ﬂ€€€€"; : COLOR 6, 10: PRINT CHR$(186): GOSUB bau: GOTO z

        CASE CHR$(0) + "?", "5": LOCATE d - 1, e - 3: COLOR 0, 7: PRINT "»ÕÕ ÕÕÕ": COLOR 0, 0: LOCATE d - 1, e: PRINT CHR$(109): GOSUB bau
                                 LOCATE d - 2, e - 3: COLOR 0, 7: PRINT CHR$(186); : COLOR 4: PRINT "€€€€€€": : COLOR 12, 4: LOCATE d - 2, e: PRINT CHR$(1): GOSUB bau
                                 LOCATE d - 3, e - 3: COLOR 0, 7: PRINT CHR$(186); : COLOR 4, 0: PRINT "€€€€‹€": GOSUB bau
                                 LOCATE d - 4, e + 2: COLOR 0, 10: PRINT CHR$(220): GOSUB bau: GOTO z

        CASE CHR$(0) + CHR$(64), "6":

                                 LOCATE d - 1, e - 2: COLOR 8, 6: PRINT "»Õ ¡º": COLOR 0, 0: LOCATE d - 1, e: PRINT CHR$(119): GOSUB bau
                                 LOCATE d - 2, e - 2: COLOR 8, 6: PRINT "∫€€€∫": LOCATE d - 2, e + 1
                                 IF b$ = "6" THEN COLOR 1, 0 ELSE COLOR 4, 0
                                 PRINT CHR$(219): GOSUB bau
                                 LOCATE d - 3, e - 2: COLOR 8, 6: PRINT "∫€€€∫": COLOR 8, 0: LOCATE d - 3, e - 1: PRINT CHR$(223): GOSUB bau: GOTO z

        CASE CHR$(0) + "A", "7": LOCATE d - 1, e - 3: COLOR 0, 6: PRINT "»ÕÕ Õ"; : COLOR 0, 10: PRINT "Õ Õº": COLOR 0, 0: LOCATE d - 1, e: PRINT CHR$(118): GOSUB bau
                                 LOCATE d - 2, e - 3: COLOR 0, 6: PRINT CHR$(186); : COLOR 6, 0: PRINT "€€€€": COLOR 0, 10: LOCATE d - 2, e + 5: PRINT CHR$(186): GOSUB bau
                                 LOCATE d - 3, e - 3: COLOR 0, 6: PRINT CHR$(186); : COLOR 6, 0: PRINT "€€€€": COLOR 0, 10: LOCATE d - 3, e + 5: PRINT CHR$(186): GOSUB bau
                                 LOCATE d - 4, e - 3: COLOR 0, 6: PRINT CHR$(186); : COLOR 6, 0: PRINT "€€ﬂ€": COLOR 0, 10: LOCATE d - 4, e + 2: PRINT "ÕÕÕª": GOTO z

        CASE CHR$(0) + "B", "8": LOCATE d - 1, e - 3: COLOR 6, 15: PRINT "»ÕÕ ÕÕÕ": COLOR 0, 0: LOCATE d - 1, e: PRINT CHR$(112): GOSUB bau
                                 LOCATE d - 2, e - 3: COLOR 6, 15: PRINT CHR$(186); : COLOR 8, 0: PRINT "€€€€€€": GOSUB bau
                                 LOCATE d - 3, e - 3: COLOR 6, 15: PRINT CHR$(186); : COLOR 8, 0: PRINT "€€€€€€": GOSUB bau: GOTO z

        END SELECT


bau:
        FOR a = 1 TO 8: FOR b = 1 TO SPEED * 2
        NEXT b: SOUND 3000, .1: NEXT a: RETURN
        

z: DO: LOOP UNTIL INKEY$ = "": END SUB

SUB Feld

        COLOR 10, 10: FOR a = 1 TO 100
        LOCATE INT(RND * 18) + 2, INT(RND * 78) + 2: PRINT CHR$(6): NEXT a
        COLOR 8: FOR a = 1 TO 10: b = INT(RND * 16) + 3: c = INT(RND * 72) + 3
        LOCATE b, c: PRINT "‹‹ ‹‹"
        LOCATE b + 1, c - 1: PRINT "ﬂ€€€€ﬂﬂ"
        NEXT a: COLOR 6: FOR a = 1 TO 10: b = INT(RND * 16) + 3: c = INT(RND * 72) + 3
        LOCATE b, c: PRINT "‹‹€€‹"
        LOCATE b + 1, c - 1: PRINT "ﬂ€€ﬂﬂ€ﬂ": NEXT a
        b = INT(RND * 16) + 3: c = INT(RND * 12) + 62
        COLOR 1, 10: LOCATE b, c: PRINT "‹€€‹€ﬂ‹": LOCATE b + 1, c + 1: PRINT "ﬂﬂﬂ"

END SUB

SUB Rahmen

        COLOR 8, 6: FOR a = 1 TO 80
        LOCATE 1, a: IF a = 1 THEN PRINT CHR$(201) ELSE IF a = 80 THEN PRINT CHR$(187) ELSE PRINT CHR$(205)
        LOCATE 20, a: IF a = 1 THEN PRINT CHR$(200) ELSE IF a = 80 THEN PRINT CHR$(188) ELSE PRINT CHR$(205)
        NEXT a: FOR a = 2 TO 19
        LOCATE a, 1: PRINT CHR$(186): LOCATE a, 80: PRINT CHR$(186): NEXT a
        COLOR 0, 10: FOR a = 2 TO 19
        LOCATE a, 2: PRINT SPACE$(78): NEXT a
        COLOR 6, 0: LOCATE 22, 3: PRINT "SPIELER 1": LOCATE 22, 43: PRINT "SPIELER 2"
        COLOR 8, 0: LOCATE 23, 3: PRINT "Last   :": LOCATE 23, 43: PRINT "Last   :"
       
END SUB

SUB Start (SPEED)

        'COLOR 15, 0: PRINT " PrÅfe deinen Rechner..."
        'ZEIT$ = TIME$
        'TIME$ = "00:00:00"
        'DO: SPEED = SPEED + 1
        'IF TIME$ = "00:00:01" THEN EXIT DO
        'LOOP: TIME$ = ZEIT$: CLS
        SPEED = 10000
        CALL Rahmen: COLOR , 0: VIEW PRINT 22 TO 23: CLS : VIEW PRINT 1 TO 25: CALL Feld
        COLOR 8, 7: LOCATE 4, 20: PRINT SPACE$(40): LOCATE 5, 20: PRINT " *  * THE ECONOMY OF THE YEAR 1267 *  * "
        LOCATE 6, 20: PRINT " ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ "
        GOSUB menue: DO: DO: a$ = INKEY$: LOOP WHILE a$ = ""
        SELECT CASE a$
        CASE CHR$(0) + "H": IF a > 0 THEN a = a - 1 ELSE a = 3
                            GOSUB menue
        CASE CHR$(0) + "P", CHR$(9): IF a < 3 THEN a = a + 1 ELSE a = 0
                            GOSUB menue
        CASE CHR$(32), CHR$(13): SELECT CASE a
                                 CASE 0: GOTO y
                                 CASE 1: DO: LOOP UNTIL INKEY$ = "": b$ = ""
                                         COLOR 15, 10: LOCATE 10, 33, 1: PRINT " Spielfeld:  "
                                         DO: DO: c$ = INKEY$: LOOP WHILE c$ = ""
                                         IF ASC(c$) >= 48 AND ASC(c$) <= 57 THEN b$ = b$ + c$
                                         LOCATE 10, 45, 1: PRINT b$;
                                         IF LEN(b$) = 4 THEN b = VAL(b$): SOUND 500, 2: FOR c = 1 TO SPEED * 4: NEXT c: LOCATE 10, 43, 0: PRINT SPACE$(6): EXIT DO
                                         LOOP: LOCATE , , 0: GOSUB menue
                                 CASE 3: COLOR 15, 0: END
                                 END SELECT
        END SELECT: LOOP

menue:

        LOCATE 9, 33: IF a = 0 THEN COLOR 15, 1 ELSE COLOR 15, 10
        PRINT "   Start   ": LOCATE 10, 33: IF a = 1 THEN COLOR 15, 1 ELSE COLOR 15, 10
        PRINT " Spielfeld ": LOCATE 11, 33: IF a = 2 THEN COLOR 15, 1 ELSE COLOR 15, 10
        PRINT "   Hilfe   ": LOCATE 12, 33: IF a = 3 THEN COLOR 15, 1 ELSE COLOR 15, 10
        PRINT "  Beenden  ": RETURN
        
y:      IF b = 0 THEN RANDOMIZE TIMER ELSE RANDOMIZE b
        END SUB

