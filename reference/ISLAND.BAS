DECLARE SUB weiser (geld%, besitz$, stufe%, lpunkte%)
DECLARE SUB Kampf (SPEED, geld%, besitz$, lpunkte%)
DECLARE SUB CPUtesting (SPEED)
DECLARE SUB Start (stufe%)
DECLARE SUB Schwert (heldh%, heldl%, SPEED)
DECLARE SUB Levels (exith4%, exitl4%, level4%, ret%, stufe%, level1%, level2%, level3%, heldh%, heldl%, level%, exith1%, exitl1%, exith2%, exitl2%, exith3%, exitl3%, feindh1%, feindl1%, punktef1%, feindh2%, feindl2%, punktef2%, feindh3%, feindl3%,  _
punktef3%, feindh4%, feindl4%, punktef4%, land$)
DECLARE SUB Rahmen ()
                             
        LOCATE , , 0: CLEAR , , 8000: ON KEY(10) GOSUB ENDE: KEY(10) ON: ON ERROR GOTO FEHLER
        CLS : SCREEN 0: CALL CPUtesting(SPEED): CALL Start(stufe%)
nstart: maxle% = 3: level% = 1: lpunkte% = maxle%: pfeile% = 3: geld% = 5: PUNKTE = 0: krafth% = 300: nahrung% = 3: max% = 0: kraft% = 0: perlen% = 0: besitz$ = ""
        IF stufe% = 3 THEN spfeind% = 10 ELSE IF stufe% = 4 THEN spfeind% = 15 ELSE IF stufe% = 5 THEN spfeind% = 20

nextl:  COLOR , 0: schuss$ = "": CLS : IF level% <> 3 THEN CALL Rahmen ELSE GOTO 3
        CALL Levels(exith4%, exitl4%, level4%, ret%, stufe%, level1%, level2%, level3%, heldh%, heldl%, level%, exith1%, exitl1%, exith2%, exitl2%, exith3%, exitl3%, feindh1%, feindl1%, punktef1%, feindh2%, feindl2%, punktef2%, feindh3%, feindl3%,  _
punktef3%, feindh4%, feindl4%, punktef4%, land$): GOSUB anzeige: GOSUB land
        DO: GOSUB BIGIFS
        COLOR 14: LOCATE heldh%, heldl%: PRINT CHR$(2)
        SELECT CASE INKEY$
        CASE CHR$(112): GOSUB pause
        CASE CHR$(99), CHR$(67): IF nahrung% <> 0 THEN GOSUB camp ELSE BEEP
        CASE CHR$(0) + "H": IF kraft% = max% THEN kraft% = 0: krafth% = krafth% - 1: richtung$ = "N": GOSUB SICHERUNG
        CASE CHR$(0) + "P": IF kraft% = max% THEN kraft% = 0: krafth% = krafth% - 1: richtung$ = "S": GOSUB SICHERUNG
        CASE CHR$(0) + "K": IF kraft% = max% THEN kraft% = 0: krafth% = krafth% - 1: richtung$ = "W": GOSUB SICHERUNG
        CASE CHR$(0) + "M": IF kraft% = max% THEN kraft% = 0: krafth% = krafth% - 1: richtung$ = "O": GOSUB SICHERUNG
        CASE CHR$(13):
                       IF schuss$ = "" AND krafth% <> 0 AND pfeile% <> 0 AND richtung$ <> "" THEN
                       krafth% = krafth% - 1: pfeile% = pfeile% - 1: GOSUB anzeige
                       SELECT CASE richtung$
                       CASE "N": pfeil$ = CHR$(24): CASE "S": pfeil$ = CHR$(25)
                       CASE "O": pfeil$ = CHR$(26): CASE "W": pfeil$ = CHR$(27)
                       END SELECT: schuss$ = "ON": pfeilh% = heldh%: pfeill% = heldl%
                       END IF

        CASE CHR$(32): IF krafth% <> 0 AND shwert% = FIX(SPEED / 7) THEN krafth% = krafth% - 1: shwert% = 0: kraft% = 0: CALL Schwert(heldh%, heldl%, SPEED): GOSUB wirkung
        END SELECT

        COLOR 4, 0: LOCATE 23, 12: PRINT richtung$
        IF krafth% > 100 THEN COLOR 10: max% = 0 ELSE IF krafth% > 50 THEN COLOR 14: max% = FIX(SPEED / 60) ELSE COLOR 4: max% = FIX(SPEED / 20)
        IF krafth% < 0 THEN krafth% = 0: max% = FIX(SPEED / 20)
        LOCATE 19, 32: PRINT krafth%: COLOR 15: LOCATE 20, 32: PRINT nahrung%: LOCATE 21, 33: PRINT land$:
        LOCATE 23, 32: PRINT LEN(besitz$): IF LEN(besitz$) = 8 THEN END
        COLOR 11: LOCATE 23, 54: PRINT TIME$: COLOR , 10
        LOOP

SICHERUNG:
        IF heldh% = exith1% AND heldl% = exitl1% THEN level% = level1%: GOTO nextl
        IF exith2% <> 0 AND heldh% = exith2% AND heldl% = exitl2% THEN level% = level2%: GOTO nextl
        IF exith3% <> 0 AND heldh% = exith3% AND heldl% = exitl3% THEN level% = level3%: GOTO nextl
        IF exith4% <> 0 AND heldh% = exith4% AND heldl% = exitl4% THEN level% = level4%: GOTO nextl
        SELECT CASE richtung$
        CASE "N": ort% = SCREEN(heldh% - 1, heldl%)
                  IF heldh% - 1 = pfeilh% AND heldl% = pfeill% THEN RETURN
                  IF ort% = 178 THEN lpunkte% = -1: GOSUB anzeige
                  IF ort% = 2 THEN lpunkte% = lpunkte% - 1: GOSUB anzeige
                  GOSUB gegenstand: IF ok = 1 THEN ok = 0: RETURN
                  heldh% = heldh% - 1
        CASE "S": ort% = SCREEN(heldh% + 1, heldl%)
                  IF ort% = 178 THEN lpunkte% = -1: GOSUB anzeige
                  IF ort% = 2 THEN lpunkte% = lpunkte% - 1: GOSUB anzeige
                  GOSUB gegenstand: IF ok = 1 THEN ok = 0: RETURN
                  heldh% = heldh% + 1
        CASE "W": ort% = SCREEN(heldh%, heldl% - 1)
                  IF ort% = 178 THEN lpunkte% = -1: GOSUB anzeige
                  IF ort% = 2 THEN lpunkte% = lpunkte% - 1: GOSUB anzeige
                  GOSUB gegenstand: IF ok = 1 THEN ok = 0: RETURN
                  heldl% = heldl% - 1
        CASE "O": ort% = SCREEN(heldh%, heldl% + 1)
                  IF ort% = 178 THEN lpunkte% = -1: GOSUB anzeige
                  IF ort% = 2 THEN lpunkte% = lpunkte% - 1: GOSUB anzeige
                  GOSUB gegenstand: IF ok = 1 THEN ok = 0: RETURN
                  heldl% = heldl% + 1
        END SELECT: RETURN

anzeige:
        COLOR 4, 0: IF maxle% > 8 THEN maxle% = 8
        IF lpunkte% > maxle% THEN lpunkte% = maxle% ELSE IF lpunkte% = 0 THEN LOCATE 19, 16: PRINT " "
        IF lpunkte% = -1 THEN
        LOCATE 19, 15: PRINT SPACE$(9)
        COLOR , 10: LOCATE heldh%, heldl%: PRINT " "
        SOUND1 = 700: DO: SOUND1 = SOUND1 - 3: SOUND SOUND1, .5
        IF SOUND1 < 300 THEN PLAY "mbo1c2": GOTO tot
        LOOP
        ELSE
        FOR wiederh% = 1 TO lpunkte%
        LOCATE 19, 15 + wiederh%: PRINT CHR$(3); " ": NEXT wiederh%
        END IF
        COLOR 15: LOCATE 20, 9: PRINT geld%: LOCATE 21, 9: PRINT PUNKTE
        LOCATE 22, 9: PRINT pfeile%: LOCATE 22, 32: PRINT perlen%
        COLOR , 10: RETURN

gegenstand:
        IF ort% <> 43 AND ort% <> 250 AND ort% <> 8 AND ort% <> 176 AND ort% <> 178 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 2 AND ort% <> 4 THEN ok = 1: RETURN
        IF ort% = 8 THEN IF perlen% < (stufe% * 2) THEN ok = 1: RETURN ELSE perlen% = perlen% - (stufe% * 2): SOUND 500, .5: SOUND 400, .5: SOUND 500, .5 ELSE
        LOCATE heldh%, heldl%: IF loch% = 1 THEN loch% = 0: COLOR 6: PRINT CHR$(178) ELSE PRINT " "
        IF ort% <> 43 AND ort% <> 250 AND ort% <> 176 AND ort% <> 3 AND ort% <> 24 AND ort% <> 4 AND ort% <> 173 THEN RETURN ELSE
        IF ort% = 176 THEN loch% = 1: RETURN
        FOR SOUND1% = 440 TO 1000 STEP 80: SOUND SOUND1%, 500 / 1000: NEXT SOUND1%
        PUNKTE = PUNKTE + 20
        IF ort% = 43 THEN maxle% = maxle% + 1: lpunkte% = maxle%
        IF ort% = 250 THEN perlen% = perlen% + 1
        IF ort% = 24 THEN pfeile% = pfeile% + 1
        IF ort% = 173 THEN krafth% = krafth% + 20
        IF ort% = 3 THEN lpunkte% = lpunkte% + 1
        IF ort% = 4 THEN geld% = geld% + 1
        GOSUB anzeige: RETURN

feind:
        RANDOMIZE TIMER: richt% = INT(RND * 2) + 1
        IF heldh% = feindh% AND heldl% = feindl% THEN lpunkte% = lpunkte% - 1: GOSUB anzeige: RETURN
        IF heldh% = feindh% THEN richt% = 2
        IF heldl% = feindl% THEN richt% = 1
        LOCATE feindh%, feindl%: PRINT " "
        SELECT CASE richt%
        CASE 1:
                IF heldh% < feindh% THEN
                ort% = SCREEN(feindh% - 1, feindl%)
                IF loch% = 1 AND feindh% = heldh% + 1 THEN RETURN
                IF ort% <> 32 AND ort% <> 43 AND ort% <> 173 AND ort% <> 3 AND ort% <> 2 AND ort% <> 4 THEN RETURN ELSE feindh% = feindh% - 1
                ELSE
                ort% = SCREEN(feindh% + 1, feindl%)
                IF loch% = 1 AND feindl% = heldl% AND feindh% = heldh% - 1 THEN RETURN
                IF ort% <> 32 AND ort% <> 43 AND ort% <> 173 AND ort% <> 3 AND ort% <> 2 AND ort% <> 4 THEN RETURN ELSE feindh% = feindh% + 1
                END IF
        CASE 2:
                IF heldl% < feindl% THEN
                ort% = SCREEN(feindh%, feindl% - 1)
                IF loch% = 1 AND feindh% = heldh% AND feindl% = heldl% + 1 THEN RETURN
                IF ort% <> 32 AND ort% <> 43 AND ort% <> 173 AND ort% <> 3 AND ort% <> 2 AND ort% <> 4 THEN RETURN ELSE feindl% = feindl% - 1
                ELSE
                ort% = SCREEN(feindh%, feindl% + 1)
                IF loch% = 1 AND feindh% = heldh% AND feindl% = heldl% - 1 THEN RETURN
                IF ort% <> 32 AND ort% <> 43 AND ort% <> 173 AND ort% <> 3 AND ort% <> 2 AND ort% <> 4 THEN RETURN ELSE feindl% = feindl% + 1
                END IF
        END SELECT
        IF heldh% = feindh% AND heldl% = feindl% THEN lpunkte% = lpunkte% - 1: GOSUB anzeige
        IF pf% = 1 THEN feindh1% = feindh%: feindl1% = feindl%
        IF pf% = 2 THEN feindh2% = feindh%: feindl2% = feindl%
        IF pf% = 3 THEN feindh3% = feindh%: feindl3% = feindl%
        IF pf% = 4 THEN feindh4% = feindh%: feindl4% = feindl%
        RETURN

wirkung:

        IF feindh1% <> 0 THEN
        IF feindh1% = heldh% THEN IF feindl1% = heldl% OR feindl1% = heldl% - 1 OR feindl1% = heldl% + 1 THEN punktef1% = punktef1% - 1: SOUND 200, .5
        IF feindh1% = heldh% - 1 THEN IF feindl1% = heldl% OR feindl1% = heldl% - 1 OR feindl1% = heldl% + 1 THEN punktef1% = punktef1% - 1: SOUND 200, .5
        IF feindh1% = heldh% + 1 THEN IF feindl1% = heldl% OR feindl1% = heldl% - 1 OR feindl1% = heldl% + 1 THEN punktef1% = punktef1% - 1: SOUND 200, .5
        IF punktef1% = 0 THEN COLOR 4: LOCATE feindh1%, feindl1%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh1%, feindl1%: PRINT " ": feindh1% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh2% <> 0 THEN
        IF feindh2% = heldh% THEN IF feindl2% = heldl% OR feindl2% = heldl% - 1 OR feindl2% = heldl% + 1 THEN punktef2% = punktef2% - 1: SOUND 200, .5
        IF feindh2% = heldh% - 1 THEN IF feindl2% = heldl% OR feindl2% = heldl% - 1 OR feindl2% = heldl% + 1 THEN punktef2% = punktef2% - 1: SOUND 200, .5
        IF feindh2% = heldh% + 1 THEN IF feindl2% = heldl% OR feindl2% = heldl% - 1 OR feindl2% = heldl% + 1 THEN punktef2% = punktef2% - 1: SOUND 200, .5
        IF punktef2% = 0 THEN COLOR 4: LOCATE feindh2%, feindl2%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh2%, feindl2%: PRINT " ": feindh2% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh3% <> 0 THEN
        IF feindh3% = heldh% THEN IF feindl3% = heldl% OR feindl3% = heldl% - 1 OR feindl3% = heldl% + 1 THEN punktef3% = punktef3% - 1: SOUND 200, .5
        IF feindh3% = heldh% - 1 THEN IF feindl3% = heldl% OR feindl3% = heldl% - 1 OR feindl3% = heldl% + 1 THEN punktef3% = punktef3% - 1: SOUND 200, .5
        IF feindh3% = heldh% + 1 THEN IF feindl3% = heldl% OR feindl3% = heldl% - 1 OR feindl3% = heldl% + 1 THEN punktef3% = punktef3% - 1: SOUND 200, .5
        IF punktef3% = 0 THEN COLOR 4: LOCATE feindh3%, feindl3%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh3%, feindl3%: PRINT " ": feindh3% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh4% <> 0 THEN
        IF feindh4% = heldh% THEN IF feindl4% = heldl% OR feindl4% = heldl% - 1 OR feindl4% = heldl% + 1 THEN punktef4% = punktef4% - 1: SOUND 200, .5
        IF feindh4% = heldh% + 1 THEN IF feindl4% = heldl% OR feindl4% = heldl% - 1 OR feindl4% = heldl% + 1 THEN punktef4% = punktef4% - 1: SOUND 200, .5
        IF feindh4% = heldh% - 1 THEN IF feindl4% = heldl% OR feindl4% = heldl% - 1 OR feindl4% = heldl% + 1 THEN punktef4% = punktef4% - 1: SOUND 200, .5
        IF punktef4% = 0 THEN COLOR 4: LOCATE feindh4%, feindl4%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh4%, feindl4%: PRINT " ": feindh4% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF: RETURN

schuss:
        LOCATE pfeilh%, pfeill%: PRINT " "
        SELECT CASE pfeil$
        CASE CHR$(24): pfeilh% = pfeilh% - 1: CASE CHR$(25): pfeilh% = pfeilh% + 1
        CASE CHR$(26): pfeill% = pfeill% + 1: CASE CHR$(27): pfeill% = pfeill% - 1
        END SELECT
        ort% = SCREEN(pfeilh%, pfeill%)
        IF ort% <> 32 AND ort% <> 2 AND ort% <> 3 AND ort% <> 4 OR pfeilh% = exith1% AND pfeill% = exitl1% OR pfeilh% = exith2% AND pfeill% = exitl2% OR pfeilh% = exith3% AND pfeill% = exitl3% OR pfeilh% = exith4% AND pfeill% = exitl4% THEN schuss$  _
= "": RETURN
        IF feindh1% <> 0 AND pfeilh% = feindh1% AND pfeill% = feindl1% THEN
        punktef1% = 0: COLOR 4: LOCATE feindh1%, feindl1%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh1%, feindl1%: PRINT " ":  feindh1% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh2% <> 0 AND pfeilh% = feindh2% AND pfeill% = feindl2% THEN
        punktef2% = 0: COLOR 4: LOCATE feindh2%, feindl2%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh2%, feindl2%: PRINT " ":  feindh2% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh3% <> 0 AND pfeilh% = feindh3% AND pfeill% = feindl3% THEN
        punktef3% = 0: COLOR 4: LOCATE feindh3%, feindl3%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh3%, feindl3%: PRINT " ":  feindh3% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        IF feindh4% <> 0 AND pfeilh% = feindh4% AND pfeill% = feindl4% THEN
        punktef4% = 0: COLOR 4: LOCATE feindh4%, feindl4%: PRINT CHR$(207): BEEP: FOR a = 1 TO SPEED: NEXT a: LOCATE feindh4%, feindl4%: PRINT " ":  feindh4% = 0: PUNKTE = PUNKTE + 50: GOSUB anzeige
        END IF
        COLOR 6: LOCATE pfeilh%, pfeill%: PRINT pfeil$: RETURN

3       IF ret% = 13 THEN CALL Kampf(SPEED, geld%, besitz$, lpunkte%): heldh% = 0: level% = ret%: GOTO nextl
        IF ret% = 14 THEN CALL weiser(geld%, besitz$, stufe%, lpunkte%): heldh% = 0: level% = ret%: GOTO nextl
        COLOR 0, 6: LOCATE 2, 35: PRINT "    SHOP    "
        COLOR 15, 0: LOCATE 4, 5: PRINT "ANGEBOTE:"
        LOCATE 6, 12: PRINT "1)   = Lebenspunkt......... $ 5": COLOR 4: LOCATE 6, 15: PRINT CHR$(3): COLOR 15
        LOCATE 7, 12: PRINT "2)   = Pfeil............... $ 5": COLOR 6: LOCATE 7, 15: PRINT CHR$(24): COLOR 15
        LOCATE 6, 49: PRINT "3)  Lotto, Gewinn 20.... $ 8"
        LOCATE 7, 49: PRINT "4)  Essen............... $ 5"
        LOCATE 8, 12: PRINT "5)     LANDBESITZ.......... $ 25"
        LOCATE 8, 49: PRINT "0)     Exit"
        LOCATE 12, 5: PRINT "INVENTAR:": LOCATE 14, 15: PRINT "Lebenspunkte:"
        LOCATE 15, 15: PRINT "Pfeile:": LOCATE 16, 15: PRINT "Essen:"
        LOCATE 17, 15: PRINT "GOLD:"
        DO: SELECT CASE INKEY$
        CASE CHR$(48), CHR$(27): heldh% = 0: level% = ret%: GOTO nextl
        CASE CHR$(49): IF geld% < 5 OR lpunkte% = 3 THEN BEEP ELSE geld% = geld% - 5: lpunkte% = lpunkte% + 1
        CASE CHR$(50): IF geld% < 5 THEN BEEP ELSE geld% = geld% - 5: pfeile% = pfeile% + 1
        CASE CHR$(51): IF geld% < 8 THEN BEEP ELSE geld% = geld% - 8: GOSUB lotto
        CASE CHR$(52): IF geld% < 5 THEN BEEP ELSE geld% = geld% - 5: nahrung% = nahrung% + 1
        CASE CHR$(53):
                       IF geld% < 25 THEN
                       BEEP
                       ELSE
                       SELECT CASE ret%
                       CASE 1: besitz$ = besitz$ + "A"
                       CASE 6: besitz$ = besitz$ + "B"
                       CASE 7: besitz$ = besitz$ + "C"
                       CASE 11: besitz$ = besitz$ + "D"
                       CASE 12: besitz$ = besitz$ + "E"
                       CASE 15: besitz$ = besitz$ + "H"
                       END SELECT: geld% = geld% - 25
                       END IF
        END SELECT
        LOCATE 14, 28: PRINT lpunkte%: LOCATE 15, 28: PRINT pfeile%: LOCATE 17, 28: PRINT geld%: LOCATE 16, 28: PRINT nahrung%
        LOOP
       
lotto:
        COLOR 14: LOCATE 17, 35: PRINT "* LOTTO *"
        LOCATE 19, 10: INPUT "Zahl von 1 - 5 eingeben: ", a
        LOCATE 21, 30: PRINT "Bitte warten, Ziehung erfolgt...": SLEEP 3
        LOCATE 21, 30: RANDOMIZE TIMER: b = INT(RND * 5) + 1
        IF a = b THEN PRINT "Gratuliere! Du hast gewonnen."; SPACE$(10): geld% = geld% + 20 ELSE PRINT "Tut mir Leid, war wohl nix."; SPACE$(10)
        SLEEP: LOCATE 17, 30: PRINT SPACE$(50): LOCATE 19, 10: PRINT SPACE$(50): LOCATE 21, 30: PRINT SPACE$(50): COLOR 15: RETURN

tot:
        DO: LOOP UNTIL INKEY$ = ""
        COLOR 14, 3: LOCATE 8, 25: PRINT "⁄ƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒø"
        LOCATE 9, 25: PRINT "≥      * Game Over *      ≥"
        LOCATE 10, 25: PRINT "≥  Nochmals? (J/N)        ≥"
        LOCATE 11, 25: PRINT "¿ƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒƒŸ"
        COLOR 0, 10: LOCATE 9, 52: PRINT CHR$(219): LOCATE 10, 52: PRINT CHR$(219)
        LOCATE 11, 52: PRINT CHR$(219): LOCATE 12, 26: PRINT "ﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂ"
        DO: SELECT CASE INKEY$
        CASE CHR$(13), CHR$(106), CHR$(74): BEEP: heldh% = 0: level% = 1: GOTO nstart
        CASE CHR$(27), CHR$(110), CHR$(78): BEEP: GOTO ENDE
        END SELECT: LOOP

camp:
        COLOR 0, 10
        FOR wiederh% = 1 TO 4
        DO: LOOP UNTIL INKEY$ = "": LOCATE heldh%, heldl%: PRINT "Z"
        FOR a = 1 TO SPEED * 2: NEXT a
        DO: LOOP UNTIL INKEY$ = "": LOCATE heldh%, heldl%: PRINT "z"
        FOR a = 1 TO SPEED * 2: NEXT a
        NEXT wiederh%
        krafth% = 300: nahrung% = nahrung% - 1: kraft% = 0
        GOSUB anzeige: RETURN

BIGIFS:
        IF shwert% < FIX(SPEED / 7) THEN shwert% = shwert% + 1
        IF schuss$ = "ON" THEN schuss% = schuss% + 1
        IF kraft% < max% THEN kraft% = kraft% + 1
        IF feindh1% <> 0 THEN COLOR 8: LOCATE feindh1%, feindl1%: PRINT CHR$(2): feind1% = feind1% + 1
        IF feindh2% <> 0 THEN COLOR 8: LOCATE feindh2%, feindl2%: PRINT CHR$(2): feind2% = feind2% + 1
        IF feindh3% <> 0 THEN COLOR 8: LOCATE feindh3%, feindl3%: PRINT CHR$(2): feind3% = feind3% + 1
        IF feindh4% <> 0 THEN COLOR 8: LOCATE feindh4%, feindl4%: PRINT CHR$(2): feind4% = feind4% + 1
        IF feind1% = FIX(SPEED / spfeind%) THEN feind1% = 0: pf% = 1: feindh% = feindh1%: feindl% = feindl1%: GOSUB feind
        IF feind2% = FIX(SPEED / spfeind%) + 1 THEN feind2% = 0: pf% = 2: feindh% = feindh2%: feindl% = feindl2%: GOSUB feind
        IF feind3% = FIX(SPEED / spfeind%) + 2 THEN feind3% = 0: pf% = 3: feindh% = feindh3%: feindl% = feindl3%: GOSUB feind
        IF feind4% = FIX(SPEED / spfeind%) + 3 THEN feind4% = 0: pf% = 4: feindh% = feindh4%: feindl% = feindl4%: GOSUB feind
        IF schuss% = FIX(SPEED / 200) THEN schuss% = 0: GOSUB schuss
        RETURN

pause:
        COLOR 20, 0: LOCATE 22, 70: PRINT "- PAUSE -"
        PLAY "mbmll8edef"
        DO
        COLOR 11: LOCATE 23, 54: PRINT TIME$
        LOOP WHILE INKEY$ = ""
        DO: LOOP UNTIL INKEY$ = ""
        LOCATE 22, 70: PRINT SPACE$(9)
        RETURN

land:
        COLOR 11, 0: LOCATE 21, 43
        FOR wiederh% = 1 TO LEN(besitz$)
        SELECT CASE ret%
        CASE 1: IF MID$(besitz$, wiederh%, 1) = "A" THEN PRINT "!"
        CASE 6: IF MID$(besitz$, wiederh%, 1) = "B" THEN PRINT "!"
        CASE 7: IF MID$(besitz$, wiederh%, 1) = "C" THEN PRINT "!"
        CASE 11: IF MID$(besitz$, wiederh%, 1) = "D" THEN PRINT "!"
        CASE 12: IF MID$(besitz$, wiederh%, 1) = "E" THEN PRINT "!"
        CASE 13: IF MID$(besitz$, wiederh%, 1) = "F" THEN PRINT "!"
        CASE 14: IF MID$(besitz$, wiederh%, 1) = "G" THEN PRINT "!"
        CASE 15: IF MID$(besitz$, wiederh%, 1) = "H" THEN PRINT "!"
        END SELECT: NEXT wiederh%: COLOR , 10: RETURN

FEHLER: BEEP: BEEP: COLOR 4, 0: LOCATE 1, 1, 0: PRINT " UNERWARTETER FEHLER (NR."; ERR; ") AUFGETRETEN, PROGRAMM WIRD ABGEBROCHEN. ": SLEEP: END

ENDE:   KEY(10) OFF: COLOR 15, 0: FOR wiederh% = 1 TO 25
        LOCATE 25, 1: PRINT : SOUND 500, .5
        FOR a = 1 TO FIX(SPEED / 5): NEXT a: NEXT wiederh%:
        LOCATE 2, 2: PRINT "Vielen Dank fÅr's spielen!": SLEEP: END

SUB CPUtesting (SPEED)

        PRINT " PrÅfe deinen Rechner..."
        'ZEIT$ = TIME$
        'TIME$ = "00:00:00"
        'DO: SPEED = SPEED + 1
        'IF TIME$ = "00:00:01" THEN EXIT DO
        'LOOP
        'TIME$ = ZEIT$
        SPEED = 2500
END SUB

SUB Kampf (SPEED, geld%, besitz$, lpunkte%)

        DO: LOOP UNTIL INKEY$ = "": COLOR 15, 0: CLS
        heldkraft% = 0: heldges% = 300: feindkraft% = 0: ver% = 0: wiederh% = 0: wartenz% = 0: warten% = 0
        IF stufe% = 3 THEN feindges% = 280 ELSE IF stufe% = 4 THEN feindges% = 330 ELSE feindges% = 380
        COLOR 0, 6: LOCATE 2, 34: PRINT " *TURNIER* "
        COLOR 7, 0: LOCATE 4, 3
        FOR wiederh% = 1 TO LEN(besitz$)
        IF MID$(besitz$, wiederh%, 1) = "F" THEN PRINT "Oh, nein! Du hast meinen Ritter schon besiegt.": SLEEP: GOTO Y
        NEXT wiederh%
        IF geld% < 20 THEN PRINT "He, dein Geld reicht nicht fÅr den Kampf! Verschwinde!": SLEEP: GOTO Y
        PRINT "Willst du gegen meinen Champion antreten? Gewinst du, so Åberschreibe ich"
        LOCATE 5, 3: PRINT "dir mein Land, verlierst du jedoch, musst du sehen, wo du bleibst. Die"
        LOCATE 6, 3, 1: PRINT "TeilnahmegebÅhr betrÑgt $ 20. Na? (J/N) ";
        DO: SELECT CASE INKEY$
        CASE CHR$(27), "n", "N": LOCATE 4, 3, 0: GOTO Y
        CASE CHR$(13), "j", "J": EXIT DO
        END SELECT: LOOP
        geld% = geld% - 20
        LOCATE 18, 3: PRINT "Held:   Kraft:"; heldkraft%: LOCATE 18, 24: PRINT "Gesundheit:"; heldges%
        LOCATE 20, 3: PRINT "Champ:  Kraft:"; feindkraft%: LOCATE 20, 24: PRINT "Gesundheit:"; feindges%
        COLOR 6, 10: LOCATE 10, 34, 0: PRINT "…ÕÕÕÕÕÕÕÕÕª"
        LOCATE 11, 34: PRINT "∫   "; : COLOR 14: PRINT CHR$(2); : COLOR 8: PRINT " "; CHR$(2); : COLOR 6: PRINT "   ∫"
        LOCATE 12, 34: PRINT "»ÕÕÕÕÕÕÕÕÕº": COLOR 7, 0
        LOCATE 4, 3: PRINT "Na gut, ich hoffe, du bist versichert. Na ja, ich erklÑre dir die Regeln:"
        LOCATE 5, 3: PRINT "Du siehst unten deine Kraft. DrÅckst Du [SPACE], so wird ein Schlag aus-"
        LOCATE 6, 3: PRINT "gefÅhrt, und der Gegner verliert Lebenskraft. Wenn die Lebenskraft auf 0"
        LOCATE 7, 3: PRINT "steht, Dann gute Nacht!... DrÅcke eine Taste": SLEEP
        DO: wiederh% = wiederh% + 1
        IF heldges% < 0 THEN heldges% = 0
        IF feindges% < 0 THEN feindges% = 0
        IF wiederh% = FIX(SPEED / 100) THEN
        IF heldkraft% < 20 THEN heldkraft% = heldkraft% + 1 ELSE heldkraft% = 0
        IF feindkraft% < 20 THEN feindkraft% = feindkraft% + 1 ELSE feindkraft% = 0
        wiederh% = 0
        END IF
        COLOR 7, 0: LOCATE 18, 3: PRINT "Held:   Kraft:"; heldkraft%: LOCATE 18, 24: PRINT "Gesundheit:"; heldges%
        LOCATE 20, 3: PRINT "Champ:  Kraft:"; feindkraft%: LOCATE 20, 24: PRINT "Gesundheit:"; feindges%
        IF heldges% = 0 THEN ver% = 1: EXIT DO ELSE IF feindges% = 0 THEN ver% = 2: EXIT DO
        a$ = INKEY$: IF a$ = CHR$(32) THEN feindges% = feindges% - heldkraft%: heldkraft% = 0: GOSUB schlag
        IF wartenz% = 0 THEN RANDOMIZE TIMER: warten% = INT(RND * 400) + 100
        wartenz% = wartenz% + 1
        IF wartenz% = warten% THEN heldges% = heldges% - feindkraft%: feindkraft% = 0: GOSUB schlag: wartenz% = 0
        LOOP
        PLAY "mnmfl10o3bbbbaaaal2g>"
        COLOR 4, 0: LOCATE 11, 34
        IF ver% = 1 THEN PRINT " Verloren! ": SLEEP: lpunkte% = lpunkte% - 1: GOTO Y ELSE PRINT "Gratuliere!": SLEEP
        besitz$ = besitz$ + "F": GOTO Y

schlag:
        SOUND 200, .3
        COLOR 8, 10: LOCATE 11, 39: PRINT CHR$(196)
        FOR a = 1 TO FIX(SPEED / 2): NEXT a
        LOCATE 11, 39: PRINT " ": RETURN

Y: DO: LOOP UNTIL INKEY$ = "": END SUB

SUB Levels (exith4%, exitl4%, level4%, ret%, stufe%, level1%, level2%, level3%, heldh%, heldl%, level%, exith1%, exitl1%, exith2%, exitl2%, exith3%, exitl3%, feindh1%, feindl1%, punktef1%, feindh2%, feindl2%, punktef2%, feindh3%, feindl3%, punktef3% _
, feindh4%, feindl4%, punktef4%, land$)

        feindh1% = 0: feindl1% = 0: punktef1% = stufe%: feindh2% = 0: feindl2% = 0: punktef2% = stufe%
        feindh3% = 0: feindl3% = 0: punktef3% = stufe%: feindh4% = 0: feindl4% = 0: punktef4% = stufe%
        exith1% = 0: exith2% = 0: exith3% = 0: exith4% = 0
        ret% = 0: COLOR , 10: ON level% GOTO 1, 2, 0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15
0
1       IF heldh% = 0 THEN heldh% = 7: heldl% = 76 ELSE heldh% = 15: heldl% = 2
        land$ = "Hillville": ret% = 1
        level2% = 3: exith2% = 6: exitl2% = 76
        level1% = 2: exith1% = 15: exitl1% = 1: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        feindh1% = 8: feindl1% = 44: feindh2% = 15: feindl2% = 20:
        haush% = 2: hausl% = 73: GOSUB haus: hausl% = 65: GOSUB haus: LOCATE exith2%, exitl2%: PRINT " ": COLOR 15, 4: LOCATE 4, 75: PRINT "SHOP"
        COLOR 6, 10: LOCATE 2, 55: PRINT CHR$(186): LOCATE 3, 55: PRINT CHR$(186): LOCATE 4, 55: PRINT CHR$(186)
        LOCATE 5, 55: PRINT CHR$(186): LOCATE 6, 55: PRINT CHR$(186): LOCATE 7, 55: PRINT CHR$(186)
        LOCATE 8, 55: PRINT CHR$(186): LOCATE 9, 55: PRINT CHR$(186): LOCATE 10, 55: PRINT CHR$(200)
        LOCATE 10, 56: PRINT "ÕÕ ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ": COLOR 8: LOCATE 2, 57: PRINT "Ò Ò Ò": LOCATE 3, 57: PRINT "Ò Ò Ò"
        LOCATE 4, 57: PRINT "Ò Ò Ò": seeh% = 8: seel% = 70: GOSUB see
        COLOR 6: LOCATE 9, 56: PRINT CHR$(178)
        COLOR 10, 10: LOCATE 13, 75: PRINT "": LOCATE 14, 75: PRINT ""
        LOCATE 15, 75: PRINT "": LOCATE 16, 75: PRINT "": LOCATE 9, 74: PRINT CHR$(5)
        LOCATE 6, 56: PRINT "     ": LOCATE 8, 59:  PRINT "     "
        LOCATE 7, 45: PRINT "     ": LOCATE 5, 47: PRINT " "
        LOCATE 5, 56: PRINT CHR$(6): LOCATE 10, 50: PRINT CHR$(6): LOCATE 12, 61: PRINT CHR$(6)
        COLOR 8: FOR wiederh% = 2 TO 16
        LOCATE wiederh%, 43: PRINT CHR$(219)
        NEXT wiederh%: LOCATE 8, 43: PRINT " "
        steinh% = 3: steinl% = 45: GOSUB stein: steinh% = 11: steinl% = 70: GOSUB stein: haush% = 11: hausl% = 62: GOSUB haus
        COLOR 6: FOR wiederh% = 12 TO 15: FOR wiederh1% = 45 TO 60
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178)
        NEXT wiederh1%: NEXT wiederh%
        FOR wiederh% = 1 TO 200
        RANDOMIZE TIMER: hohe% = INT(RND * 15) + 2: lange% = INT(RND * 40) + 3
        COLOR 10, 10: LOCATE hohe%, lange%: PRINT CHR$(34)
        NEXT wiederh%
        GOTO R

2       IF heldl% = 1 THEN heldl% = 79 ELSE IF heldh% = 16 THEN heldl% = 2 ELSE IF heldh% = 1 THEN heldh% = 16
        land$ = "Little Isle"
        exith1% = 17: exitl1% = 20: level1% = 5: exith2% = 16: exitl2% = 1: level2% = 4: exith3% = 15: exitl3% = 80: exit3% = 1
        LOCATE exith1%, exitl1%: PRINT " ": LOCATE exith2%, exitl2%: PRINT " ": LOCATE exith3%, exitl3%: PRINT " "
        feindh1% = 4: feindl1% = 75: feindh2% = 15: feindl2% = 70:
        feindh3% = 6: feindl3% = 42: feindh4% = 4: feindl4% = 76:
        schlossh% = 2: schlossl% = 67: GOSUB schloss: seeh% = 3: seel% = 60: GOSUB see
        COLOR 1: LOCATE 3, 3: PRINT "‹€€€€€‹€€‹‹€€€€‹€€€‹‹‹‹€€‹‹€€€€‹€‹‹€€€‹€€‹‹ ‹‹€€€‹€‹‹"
        LOCATE 4, 3: PRINT " €€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€  €€€€€€€"
        LOCATE 5, 3: PRINT "€€€€€€€€€€    € ﬂ        €   €€€€   €ﬂ€€€€€€ €€€€€€€€€"
        LOCATE 6, 3: PRINT "  ﬂ€€€€ﬂ                                      ﬂ€€€€ﬂ"
        LOCATE 7, 3: PRINT "ﬂ€€€€€€€€€€‹€€€   ‹€€€€ €‹‹ ‹€€‹€€€‹‹‹€€€€‹  €‹€€€€€ﬂ"
        LOCATE 8, 3: PRINT "‹‹€€€€€€€€€ﬂ       ‹€€  ﬂ€€‹€€€€€€€€€€€€€€€‹€€€€€"
        LOCATE 9, 3: PRINT "   €€€€€€€€€€‹‹‹ €€€€€‹€€€€€€€€€€€€€€€€€€€€€€€€€ﬂﬂ€"
        LOCATE 10, 3: PRINT " ﬂ€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€ﬂﬂ€‹"
        LOCATE 11, 3: PRINT "      ﬂﬂﬂ€€€ﬂ€€€€€€€€€ﬂﬂ€€€€€€ﬂ      ﬂ€€€ﬂ"
        LOCATE 12, 3: PRINT "          ﬂﬂ    €€ﬂ€ﬂ     €€          ‹€‹"
        steinh% = 12: steinl% = 2: GOSUB stein: seeh% = 13: seel% = 9: GOSUB see: seeh% = 12: seel% = 33: GOSUB see: seeh% = 13: seel% = 50: GOSUB see: steinh% = 15: steinl% = 20: GOSUB stein
        COLOR 10: LOCATE 5, 13: PRINT "": LOCATE 5, 20: PRINT "": LOCATE 5, 29: PRINT "": LOCATE 5, 18: PRINT ""
        LOCATE 6, 11: PRINT "": LOCATE 7, 18: PRINT "": LOCATE 7, 26: PRINT "": LOCATE 7, 30: PRINT ""
        LOCATE 8, 15: PRINT "": LOCATE 8, 25: PRINT "": LOCATE 2, 64: PRINT ""
        LOCATE 2, 55: PRINT "": LOCATE 3, 56: PRINT "": LOCATE 4, 55: PRINT "": LOCATE 5, 58: PRINT "": LOCATE 13, 41: PRINT "    "
        LOCATE 14, 8: PRINT "": LOCATE 16, 10: PRINT "   ": LOCATE 16, 30: PRINT "            "
        LOCATE 8, 60: PRINT "            ": LOCATE 10, 60: PRINT "                ": LOCATE 11, 60: PRINT "           "
        LOCATE 13, 65: PRINT "           ": LOCATE 14, 60: PRINT "           "
        GOTO R

4       IF heldh% = 16 THEN heldl% = 79 ELSE IF heldh% = 17 THEN heldh% = 2
        land$ = "Doomglades"
        feindh1% = 10: feindl1% = 11: feindh2% = 11: feindl2% = 33:
        exith1% = 16: exitl1% = 80: level1% = 2: LOCATE exith1%, exitl1%: PRINT " "
        exith2% = 1: exitl2% = 2: level2% = 7: COLOR 10, 10: LOCATE exith2%, exitl2%: PRINT CHR$(5)
        COLOR 6: LOCATE 2, 2: PRINT "   ≤≤≤                 ≤≤≤≤ ≤≤≤   ≤≤≤ ≤≤   ≤   ≤≤≤  ≤≤≤   ≤≤≤≤≤≤   ≤≤≤≤≤≤≤ ≤≤≤"
        LOCATE 3, 2: PRINT "≤≤    ≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤ ≤≤≤ ≤≤≤≤ ≤ ≤≤≤ ≤≤ ≤≤ ≤≤ ≤≤ ≤≤≤≤  ≤  ≤≤≤≤≤ ≤≤≤≤        ≤"
        LOCATE 4, 2: PRINT "≤≤≤ ≤        ≤≤ ≤≤≤≤≤≤     ≤≤≤≤≤≤     ≤≤ ≤≤≤≤≤    ≤≤≤≤ ≤≤≤ ≤≤≤                "
        LOCATE 5, 2: PRINT "≤   ≤≤ ≤≤≤≤≤ ≤≤       ≤≤≤≤      ≤≤ ≤≤≤≤≤    ≤≤ ≤≤ ≤≤   ≤≤≤     ≤≤≤ ≤≤        ≤"
        LOCATE 6, 2: PRINT "  ≤≤  ≤≤     ≤≤≤≤ ≤≤≤≤≤≤≤≤ ≤≤≤≤ ≤≤  ≤    ≤≤ ≤  ≤≤≤ ≤ ≤ ≤≤≤ ≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤"
        LOCATE 7, 2: PRINT "≤≤≤≤ ≤≤≤ ≤≤≤≤ ≤   ≤≤≤      ≤≤   ≤≤≤ ≤ ≤ ≤≤≤ ≤ ≤≤≤    ≤ ≤≤≤ ≤≤≤       ≤≤≤ ≤  ≤≤"
        LOCATE 8, 2: PRINT "≤≤≤≤   ≤  ≤≤    ≤≤≤   ≤≤≤≤ ≤≤ ≤ ≤≤≤   ≤ ≤≤≤    ≤≤ ≤≤≤≤         ≤≤≤≤≤     ≤≤  ≤"
        LOCATE 9, 2: PRINT "≤≤   ≤ ≤≤ ≤ ≤≤≤ ≤≤ ≤≤ ≤≤≤≤  ≤≤≤ ≤   ≤≤≤ ≤≤≤≤≤≤ ≤≤  ≤≤≤≤ ≤≤≤≤≤≤ ≤≤    ≤≤≤≤≤≤≤ ≤"
        LOCATE 10, 2: PRINT "≤≤ ≤≤≤      ≤≤  ≤≤≤≤  ≤≤≤≤≤  ≤≤ ≤ ≤≤≤≤  ≤≤≤≤   ≤≤ ≤≤≤≤≤     ≤≤ ≤≤ ≤≤≤≤ ≤≤≤≤  ≤"
        LOCATE 11, 2: PRINT "≤≤≤ ≤≤≤≤≤≤ ≤≤≤ ≤≤≤≤  ≤≤≤≤ ≤≤      ≤    ≤≤≤   ≤≤≤≤       ≤≤≤ ≤≤ ≤≤        ≤≤ ≤≤"
        LOCATE 12, 2: PRINT "≤≤≤≤ ≤≤≤≤≤ ≤≤≤      ≤≤≤≤ ≤≤≤≤≤ ≤≤≤≤ ≤≤≤≤≤≤ ≤      ≤≤≤≤≤ ≤≤≤    ≤≤≤≤≤≤≤≤≤    ≤≤"
        LOCATE 13, 2: PRINT "≤≤≤≤   ≤≤      ≤≤≤≤≤≤≤       ≤≤ ≤≤≤        ≤≤≤≤≤≤≤      ≤≤≤≤≤≤ ≤≤≤≤    ≤≤≤≤ ≤≤"
        LOCATE 14, 2: PRINT "≤≤≤≤ ≤ ≤  ≤ ≤≤≤≤≤≤≤≤≤             ≤≤≤≤≤≤≤ ≤≤≤≤≤≤  ≤≤ ≤≤≤≤≤          ≤≤ ≤≤≤  ≤≤"
        LOCATE 15, 2: PRINT "≤≤≤≤ ≤   ≤≤   ≤              ≤ ≤≤         ≤      ≤≤≤ ≤≤≤   ≤ ≤≤≤≤≤≤ ≤≤   ≤≤ ≤≤"
        LOCATE 16, 2: PRINT "≤≤≤  ≤≤≤≤≤≤≤≤≤ ≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤   ≤≤≤≤≤≤≤≤  ≤≤≤ ≤≤     ≤≤≤≤≤≤≤      "
        COLOR 10: LOCATE 3, 71: PRINT "": LOCATE 4, 71: PRINT "": LOCATE 5, 71: PRINT ""
        LOCATE 13, 24: PRINT "": LOCATE 14, 23: PRINT "": LOCATE 15, 23: PRINT ""
        GOTO R

5       IF heldh% = 17 THEN heldh% = 2 ELSE IF heldh% = 1 THEN heldh% = 16 ELSE IF heldl% = 1 THEN heldl% = 79 ELSE IF heldh% = 1 THEN heldh% = 16
        land$ = "The Lakes"
        feindh1% = 13: feindl1% = 25: feindh2% = 16: feindl2% = 4:
        exith1% = 1: exitl1% = 20: level1% = 2: COLOR 10, 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 17: exitl2% = 2: level2% = 6: LOCATE exith2%, exitl2%: PRINT CHR$(5)
        exith3% = 14: exitl3% = 80: level3% = 9: LOCATE exith3%, exitl3%: PRINT " "
        COLOR 1: LOCATE 2, 2: PRINT "       ‹€€€€€€€€€€   €€€€ﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂﬂ€€€€ﬂ  ‹‹€€€€€€€€€€€      €€€€ €€€€€€"
        LOCATE 3, 2: PRINT " €€‹€€ €€€€€€€€€€€€€   €€ €€€€€€€€€€€€€€         €€€€€€€      €€€€  €     €€€€"
        LOCATE 4, 2: PRINT "ﬂ€€€€€      €€€€€€€€€€     €€€€€€€€€€€€               €€ €€€€€€€€€€   €€€     "
        LOCATE 5, 2: PRINT "€€€€€€ €€€€   €€    €€€ €€         €€€€          €€€€  € €       €€€€€€€€ €€€ "
        LOCATE 6, 2: PRINT " €€€€€  ﬂ€€€€    €€     ﬂ€€€€€€€€€    € €€€€€€€ €€€€€€   € €€€€€ €€€      €€€€"
        LOCATE 7, 2: PRINT "€€€€€€€€ €€€€€€€€€€€€€€€    €€€€€€€€€ €    €€€€   €€€€€€€€ €€€€€ €€  €€€€€€€€€"
        LOCATE 8, 2: PRINT "ﬂ€€€€€€€     €€€€€€          €€€€ﬂ    € €€   €€€€  €       €€€€€  € €€        "
        LOCATE 9, 2: PRINT "‹€€€€€   €€€ €€€€€               ‹€€€   €€€€ €€€€€ € €€€€€€€€€€€€ € ﬂ         "
        LOCATE 10, 2: PRINT "€€€€€€ €€€€€   €€€            €€€€€€€€€€€€€€ €€    € €€€          € ‹         "
        LOCATE 11, 2: PRINT " €€€€€ €€€€€€€ €€€            €€€€€€€€€€€€€  €€ €€€€ €€€          € €         "
        LOCATE 12, 2: PRINT "€€€€€€ €€€€€€€                    €€€€€   € €€€      €€€€€€€€€€€€ € €         "
        LOCATE 13, 2: PRINT " €€€€€ €€€€€€€€ €€€          €€€€   ‹‹  €   €€€€€€€€€€ﬂ           € €€        "
        LOCATE 14, 2: PRINT "   ‹‹‹         ‹€€€€       €€€€€€€€ €€€€€€€€€€€€€€€€€€ €€€€€€€€€€€€  €€       "
        LOCATE 15, 2: PRINT "     € €€€€ €€€€€€€€€€€€€€€€             €€€€€€                    € €€€€ €€€€"
        LOCATE 16, 2: PRINT "       €€€€ ﬂﬂ               ﬂ€€€€€€€€€€        €€€€€ €€€€€€€€€€€€       €€€€ "
        haush% = 8: hausl% = 22: GOSUB haus: COLOR 10
        LOCATE 2, 2: PRINT "": LOCATE 3, 42: PRINT "": LOCATE 4, 41: PRINT "": LOCATE 5, 41: PRINT ""
        LOCATE 10, 58: PRINT "": LOCATE 11, 58: PRINT "": LOCATE 8, 72: PRINT "": LOCATE 9, 71: PRINT ""
        LOCATE 10, 71: PRINT "": LOCATE 11, 71: PRINT "": LOCATE 12, 71: PRINT "": LOCATE 13, 72: PRINT "": LOCATE 14, 73: PRINT ""
        LOCATE 16, 16: PRINT "": LOCATE 14, 22: PRINT "": LOCATE 8, 21: PRINT "": LOCATE 9, 20: PRINT "": LOCATE 10, 20: PRINT "": LOCATE 11, 20: PRINT ""
        GOTO R

6       IF heldh% = 0 THEN heldh% = 15: heldl% = 6 ELSE IF heldh% = 17 THEN heldh% = 2 ELSE IF heldl% = 1 THEN heldl% = 79
        land$ = "Painstown": ret% = 6
        feindh1% = 4: feindl1% = 18: feindh2% = 4: feindl2% = 21:
        feindh3% = 14: feindl3% = 53:
        exith1% = 1: exitl1% = 2: level1% = 5: LOCATE exith1%, exitl1%: PRINT " "
        exith3% = 14: exitl3% = 80: level3% = 8: LOCATE exith3%, exitl3%: PRINT " "
        exith2% = 14: exitl2% = 6: level2% = 3
        COLOR 10: LOCATE 2, 4: PRINT CHR$(5): LOCATE 3, 4: PRINT CHR$(5): LOCATE 4, 4: PRINT CHR$(5): LOCATE 5, 4: PRINT CHR$(5): LOCATE 6, 4: PRINT CHR$(5)
        COLOR 6: LOCATE 8, 2: PRINT "ÕÕÕÕÕÕÕÕÕÕÕº": LOCATE 2, 13: PRINT "∫": LOCATE 3, 13: PRINT "∫": LOCATE 5, 13: PRINT "∫": LOCATE 6, 13: PRINT "∫": LOCATE 7, 13: PRINT "∫": LOCATE 14, 2: PRINT "Õ": LOCATE 14, 10: PRINT "ª": LOCATE 15, 10: PRINT  _
"∫"
        LOCATE 13, 48: PRINT "…Õ": LOCATE 13, 57: PRINT "Õª": LOCATE 14, 48: PRINT "∫"; SPACE$(9); "∫": LOCATE 15, 48: PRINT "»ÕÕÕÕ ÕÕÕÕº"
        LOCATE 6, 70: PRINT "»ÕÕÕÕ ÕÕÕÕ": LOCATE 7, 61: PRINT "∫": LOCATE 8, 61: PRINT "∫": LOCATE 9, 61: PRINT "»ÕÕ ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ": LOCATE 8, 74: PRINT "≤≤≤≤≤≤": COLOR 8: LOCATE 8, 62: PRINT CHR$(241)
        schlossh% = 2: schlossl% = 15: GOSUB schloss: hutteh% = 9: huttel% = 30: GOSUB hutte: huttel% = 39: GOSUB hutte: hutteh% = 13: GOSUB hutte: huttel% = 30: GOSUB hutte: haush% = 9: hausl% = 50: GOSUB haus
        haush% = 2: hausl% = 5: GOSUB haus: haush% = 10: hausl% = 3: GOSUB haus: haush% = 10: hausl% = 14: GOSUB haus: seeh% = 11: seel% = 70: GOSUB see: seeh% = 14: seel% = 65: GOSUB see
        haush% = 2: hausl% = 61: GOSUB haus: hausl% = 2: hausl% = 46: GOSUB haus: hausl% = 40: GOSUB haus
        steinh% = 2: steinl% = 54: GOSUB stein: turmh% = 13: turml% = 75: GOSUB turm
        COLOR 15, 4: LOCATE 12, 5: PRINT "SHOP": COLOR 10, 10: LOCATE exith2%, exitl2%: PRINT " "
        turmh% = 3: turml% = 30: GOSUB turm: seeh% = 7: seel% = 29: GOSUB see
        COLOR 10, 10: LOCATE 2, 71: PRINT "": LOCATE 3, 71: PRINT ""
        LOCATE 4, 71: PRINT "": LOCATE 5, 71: PRINT "":
        LOCATE 14, 49: PRINT "     ": LOCATE 10, 24: PRINT "": LOCATE 12, 22: PRINT "    ": LOCATE 14, 24: PRINT "   ": LOCATE 15, 26: PRINT ""
        LOCATE 11, 60: PRINT "      ": LOCATE 13, 60: PRINT "      ": COLOR 6
        LOCATE 2, 70: PRINT CHR$(186): LOCATE 3, 70: PRINT CHR$(186): LOCATE 4, 70: PRINT CHR$(186): LOCATE 5, 70: PRINT CHR$(186)
        GOTO R
        
7       IF heldh% = 1 THEN heldh% = 16 ELSE IF heldh% = 0 THEN heldh% = 10 ELSE IF heldl% = 1 THEN heldl% = 79
        ret% = 7: feindh1% = 13: feindl1% = 2:
        feindh2% = 16: feindl2% = 5: feindh3% = 14: feindl3% = 56:
        exith1% = 17: exitl1% = 2: level1% = 4: LOCATE exith1%, exitl1%: PRINT " "
        exith2% = 2: exitl2% = 80: level2% = 10: COLOR 10: LOCATE exith2%, exitl2%: PRINT CHR$(5)
        exith3% = 9: exitl3% = 5: level3% = 3: land$ = "Thombtown"
        haush% = 5: hausl% = 65: GOSUB haus: COLOR 6: LOCATE 5, 72: PRINT "∞∞∞∞∞∞∞∞": LOCATE 6, 72: PRINT "∞∞∞∞∞∞∞∞": LOCATE 7, 72: PRINT "∞∞∞∞∞∞∞∞"
        LOCATE 10, 65: PRINT CHR$(186): LOCATE 11, 51: PRINT "ÕÕÕÕÕÕ ÕÕÕÕÕÕÕ ÕÕÕÕ ÕÕÕÕÕÕÕÕÕ": LOCATE 8, 9: PRINT "ÕÕÕÕ"
        haush% = 11: hausl% = 3: GOSUB haus: hutteh% = 13: huttel% = 15: GOSUB hutte
        seeh% = 11: seel% = 13: GOSUB see: haush% = 5: hausl% = 13: GOSUB haus: haush% = 5: hausl% = 2: GOSUB haus
        LOCATE 9, 5: PRINT " ": COLOR 15, 4: LOCATE 7, 4: PRINT "SHOP"
        COLOR 6, 10: FOR wiederh% = 2 TO 16: LOCATE wiederh%, 21: PRINT CHR$(186): NEXT wiederh%
        LOCATE 12, 21: PRINT " ": COLOR 10: LOCATE 10, 8: PRINT ""
        LOCATE 2, 2: PRINT "": LOCATE 3, 2: PRINT "": LOCATE 4, 2: PRINT ""
        FOR wiederh% = 2 TO 16: FOR wiederh1% = 23 TO 51
        LOCATE wiederh%, wiederh1%: IF wiederh1% = 51 THEN COLOR 8: PRINT CHR$(219) ELSE COLOR 10: IF wiederh% = 2 THEN PRINT CHR$(5) ELSE PRINT CHR$(34)
        NEXT wiederh1%: NEXT wiederh%: LOCATE 15, 51: PRINT " "
        COLOR 6: FOR wiederh% = 2 TO 4: FOR wiederh1% = 52 TO 71
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178)
        NEXT wiederh1%: NEXT wiederh%
        COLOR 10: FOR wiederh% = 5 TO 9 STEP 2: FOR wiederh1% = 52 TO 64 STEP 2
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5)
        NEXT wiederh1%: NEXT wiederh%
        hutteh% = 13: huttel% = 65: GOSUB hutte: huttel% = 72: GOSUB hutte
        steinh% = 12: steinl% = 58: GOSUB stein: LOCATE 14, 55: PRINT "Ò Ò Ò": LOCATE 16, 55: PRINT "Ò Ò Ò"
        GOTO R

8       IF heldl% = 80 THEN heldl% = 2 ELSE IF heldh% = 17 THEN heldh% = 2
        exith1% = 14: exitl1% = 1: level1% = 6: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 1: exitl2% = 2: level2% = 9: LOCATE exith2%, exitl2%: PRINT " "
        land$ = "Stonewall": feindh1% = 11: feindl1% = 13:
        feindh2% = 5: feindl2% = 11: feindh3% = 4: feindl3% = 2: feindh4% = 13: feindl4% = 30
        schlossh% = 3: schlossl% = 5: GOSUB schloss: LOCATE 7, 2: PRINT "‹‹‹‹": FOR wiederh% = 17 TO 79: LOCATE 7, wiederh%: PRINT CHR$(220): NEXT wiederh%
        FOR wiederh% = 19 TO 79: LOCATE 5, wiederh%: PRINT CHR$(220): NEXT wiederh%
        turmh% = 5: turml% = 75: GOSUB turm: steinh% = 3: steinl% = 19: GOSUB stein
        COLOR 6: LOCATE 7, 11: PRINT CHR$(8): LOCATE 4, 11: PRINT " "
        COLOR 10: FOR wiederh% = 20 TO 75: LOCATE 6, wiederh%: PRINT CHR$(5): NEXT wiederh%
        haush% = 9: hausl% = 2: GOSUB haus: schlossh% = 9: schlossl% = 10: GOSUB schloss: seeh% = 15: seel% = 12: GOSUB see
        hutteh% = 8: FOR wiederh% = 23 TO 73 STEP 7
        huttel% = wiederh%: GOSUB hutte: NEXT wiederh%
        COLOR 10: FOR wiederh% = 8 TO 11: FOR wiederh1% = 29 TO 78 STEP 7
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        seeh% = 3: seel% = 45: GOSUB see
        COLOR 6: FOR wiederh% = 2 TO 4: FOR wiederh1% = 60 TO 79
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178): NEXT wiederh1%: NEXT wiederh%
        COLOR 10: FOR wiederh% = 1 TO 100
        RANDOMIZE TIMER: lange% = INT(RND * 54) + 25: hohe% = INT(RND * 5) + 12
        LOCATE hohe%, lange%: PRINT CHR$(34)
        NEXT wiederh%
        GOTO R

9       IF heldh% = 1 THEN heldh% = 16 ELSE IF heldl% = 80 THEN heldl% = 2 ELSE IF heldl% = 1 THEN heldl% = 79
        exith1% = 17: exitl1% = 2: level1% = 8: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 14: exitl2% = 1: level2% = 5: LOCATE exith2%, exitl2%: PRINT CHR$(5)
        exith3% = 2: exitl3% = 80: level3% = 11: LOCATE exith3%, exitl3%: PRINT CHR$(5)
        feindh1% = 13: feindl1% = 9: feindh2% = 2: feindl2% = 26: land$ = "The Maze"
        COLOR 8: LOCATE 2, 2: PRINT "€€€€        €€€ € €€€€€      €€€   €€€   €€€     €€€€€€€€€€€€€€€€      €€€€€  "
        LOCATE 3, 2: PRINT "€€€          €€       € €€€€ €€  €     €          €       €€€€€€€ €€€€      € "
        LOCATE 4, 2: PRINT "€€€€        €€€€€€ €€    €€€    €€€€€€€€€€ €€€€€€€€ €€€€€     €€€ €€€ €€€€€€€ "
        LOCATE 5, 2: PRINT "€€€€€€€€€€€      € €  €€  €€ €€€€        € €€€      €€€€€€€€€ €   €€€ €€€€€€€ "
        LOCATE 6, 2: PRINT "€€€       €€€ €€€€ € €€€€ €€ €€   € €€€€ €€    €€€€€        €   €€€€€ €€    € "
        LOCATE 7, 2: PRINT "€€€ €€€€€  €€ €    €  €€  €€    €€€    €  € €€€€     €€€€€€ €€€€€€€€  €€ €€   "
        LOCATE 8, 2: PRINT "€€      €€ €€ € €€€€€ €€ €€€ €€€€€ €€€  €€€      €€€€€€   €   €€   € €€€  €€€€"
        LOCATE 9, 2: PRINT "€€ €€€€ €     €  €€   €  €€           €   €€ €€€€   €€€ € €€€  € € €    €    €"
        LOCATE 10, 2: PRINT "€€ €€   €€€€€€€€   €€€€ €€€ €€€ €€€€€ €€€  €    € € €€  €     €  €   €€€€€€€ €"
        LOCATE 11, 2: PRINT "€€ €€ €          €      €€    € €    €€   €€ €€   €    €€€€€€€€€ €€€€€    €€ €"
        LOCATE 12, 2: PRINT "€  €€€€ €€€€€€€€€€ €€€€€€€€€€   € €€    €€    €€€€€€€€€€       €       €€ €€ €"
        LOCATE 13, 2: PRINT "€ €€€€€ €          €€€     €€ €€€     €€€€ €€ €          €€€€€   €€€€ €€€    €"
        LOCATE 14, 2: PRINT "  €     € €€€€€€€€€€       €€ €€€€ €€ €    €€   € €€€€€€€€    €€€€€€€€ €€€€€€€"
        LOCATE 15, 2: PRINT "€€€ €€€€€            €€   €€€      €    €€€€€€€€€   €€€    €€     €€€€        "
        LOCATE 16, 2: PRINT "    €€€€€€       €€€€€€€€€€€€€€€€€€€ €€     €€€€€€€     €€€€€€€€€             "
        COLOR 10: LOCATE 2, 6: PRINT "": LOCATE 3, 5: PRINT "": LOCATE 4, 6: PRINT "": LOCATE 2, 46: PRINT "": LOCATE 3, 45: PRINT ""
        LOCATE 15, 72: PRINT "": LOCATE 16, 72: PRINT "": LOCATE 16, 12: PRINT "": LOCATE 15, 12: PRINT "": LOCATE 14, 22: PRINT "": LOCATE 13, 24: PRINT ""
        COLOR 6: LOCATE 15, 20: PRINT CHR$(176)
        GOTO R

10      IF heldl% = 80 THEN heldl% = 2 ELSE IF heldh% = 17 THEN heldh% = 2 ELSE IF heldl% = 1 THEN heldl% = 79
        exith1% = 2: exitl1% = 1: level1% = 7: LOCATE exith1%, exitl1%: PRINT " "
        exith2% = 1: exitl2% = 79: level2% = 12: LOCATE exith2%, exitl2%: PRINT " "
        exith3% = 16: exitl3% = 80: level3% = 13: LOCATE exith3%, exitl3%: PRINT " "
        feindh1% = 15: feindl1% = 78: feindh2% = 4: feindl2% = 6:
        feindh3% = 6: feindl3% = 27: land$ = "The Front"
        haush% = 4: hausl% = 73: GOSUB haus: hausl% = 65: GOSUB haus
        COLOR , 4: LOCATE 7, 69: PRINT "   ": LOCATE 6, 67: PRINT "   ": LOCATE 5, 67: PRINT " ": LOCATE 4, 67: PRINT " "
        COLOR 6, 10: LOCATE 2, 60: PRINT CHR$(186): LOCATE 3, 60: PRINT CHR$(186): LOCATE 4, 60: PRINT "ÃÕÕÕÕ": LOCATE 4, 72: PRINT CHR$(205)
        FOR wiederh% = 6 TO 16: LOCATE wiederh%, 60: PRINT CHR$(186): NEXT wiederh%
        LOCATE 5, 60: PRINT CHR$(8): LOCATE 9, 61: PRINT "∞  ∞    ∞∞ ∞∞ ∞  ∞∞": LOCATE 10, 61: PRINT " ∞ ∞∞ ∞∞∞  ∞ ∞  ∞∞"
        seeh% = 11: seel% = 62: GOSUB see: steinh% = 2: steinl% = 62: GOSUB stein
        COLOR 10: LOCATE 13, 61: PRINT "": LOCATE 14, 61: PRINT ""
        LOCATE 15, 61: PRINT "": LOCATE 16, 61: PRINT ""
        schlossh% = 2: schlossl% = 3: GOSUB schloss: turmh% = 5: turml% = 17: GOSUB turm: COLOR 8: LOCATE 7, 16: PRINT "€€"
        LOCATE 7, 20: PRINT "€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€€"
        FOR wiederh% = 2 TO 6 STEP 2: FOR wiederh1% = 50 TO 58 STEP 2
        LOCATE wiederh%, wiederh1%: PRINT CHR$(241): NEXT wiederh1%: NEXT wiederh%
        hutteh% = 2: huttel% = 40: GOSUB hutte: seeh% = 3: seel% = 32: GOSUB see: turmh% = 5: turml% = 33: GOSUB turm: turmh% = 3: turml% = 25: GOSUB turm
        steinh% = 2: steinl% = 19: GOSUB stein
        COLOR 10: FOR wiederh% = 10 TO 16: FOR wiederh1% = 2 TO 20
        LOCATE wiederh%, wiederh1%
        IF wiederh% / 2 <> FIX(wiederh% / 2) AND wiederh1% / 2 <> FIX(wiederh1% / 2) THEN PRINT CHR$(5) ELSE PRINT CHR$(34)
        NEXT wiederh1%: NEXT wiederh%: LOCATE 14, 56: PRINT CHR$(5)
        hutteh% = 8: FOR wiederh% = 24 TO 55 STEP 7
        huttel% = wiederh%: GOSUB hutte: NEXT wiederh%
        COLOR 10: FOR wiederh% = 8 TO 10: FOR wiederh1% = 30 TO 60 STEP 7
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        COLOR 6: FOR wiederh% = 12 TO 16: FOR wiederh1% = 25 TO 50
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178): NEXT wiederh1%: NEXT wiederh%
        seeh% = 13: seel% = 52: GOSUB see
        GOTO R

11      IF heldl% = 80 THEN heldl% = 2 ELSE IF heldh% = 0 THEN heldh% = 8 ELSE IF heldh% = 17 THEN heldh% = 2
        exith1% = 2: exitl1% = 1: level1% = 9: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 1: exitl2% = 79: level2% = 14: LOCATE exith2%, exitl2%: PRINT " "
        exith3% = 16: exitl3% = 80: level3% = 15: LOCATE exith3%, exitl3%: PRINT " "
        exith4% = 7: exitl4% = 18: level4% = 3: land$ = "Waytown": ret% = 11
        feindh1% = 2: feindl1% = 7: feindh2% = 11: feindl2% = 60:
        feindh3% = 14: feindl3% = 40: feindh4% = 5: feindl4% = 70:
        haush% = 3: hausl% = 15: GOSUB haus: hausl% = 25: GOSUB haus: hutteh% = 4: huttel% = 36: GOSUB hutte: hutteh% = 8: GOSUB hutte: huttel% = 45: GOSUB hutte
        schlossh% = 2: schlossl% = 45: GOSUB schloss: haush% = 2: hausl% = 60: GOSUB haus: haush% = 11: hausl% = 68: GOSUB haus
        COLOR 15, 4: LOCATE 5, 17: PRINT "SHOP": COLOR 6, 10: LOCATE exith4%, exitl4%: PRINT CHR$(8)
        FOR wiederh% = 2 TO 11: LOCATE wiederh%, 12: PRINT CHR$(186): NEXT wiederh%
        FOR wiederh% = 13 TO 16: LOCATE wiederh%, 64: PRINT CHR$(186): NEXT wiederh%: LOCATE 15, 64: PRINT " "
        LOCATE 12, 12: PRINT "»ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÀÕÕÕ": LOCATE 12, 75: PRINT "ÕÕÕÕ"
        turmh% = 8: turml% = 75: GOSUB turm: COLOR 6: LOCATE 13, 75: PRINT "∞∞∞∞∞"
        seeh% = 10: seel% = 15: GOSUB see: turmh% = 3: turml% = 3: GOSUB turm: turmh% = 7: GOSUB turm
        hutteh% = 7: huttel% = 68: GOSUB hutte
        COLOR 10: FOR wiederh% = 13 TO 16 STEP 2: FOR wiederh1% = 3 TO 62 STEP 2
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        LOCATE 9, 23: PRINT "        ": LOCATE 11, 24: PRINT "       "
        COLOR 6: FOR wiederh% = 8 TO 10: FOR wiederh1% = 52 TO 64
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178): NEXT wiederh1%: NEXT wiederh%
        LOCATE 10, 68: PRINT CHR$(186)
        COLOR 8: FOR wiederh% = 2 TO 6 STEP 2: FOR wiederh1% = 68 TO 78 STEP 2
        LOCATE wiederh%, wiederh1%: PRINT CHR$(241): NEXT wiederh1%: NEXT wiederh%
        GOTO R

12      IF heldh% = 1 THEN heldh% = 16 ELSE IF heldh% = 0 THEN heldh% = 7
        exith1% = 17: exitl1% = 79: level1% = 10: LOCATE exith1%, exitl1%: PRINT " "
        exith2% = 6: exitl2% = 5: level2% = 3: ret% = 12: land$ = "Lostworld"
        feindh1% = 12: feindl1% = 23: feindh2% = 12: feindl2% = 79:
        feindh3% = 9: feindl3% = 40: feindh4% = 9: feindl4% = 5:
        COLOR 6: LOCATE 2, 2: PRINT "≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤"
        LOCATE 3, 2: PRINT "≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤   ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤     ≤"
        LOCATE 4, 2: PRINT "≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤  ≤ ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤        ≤≤≤≤≤≤≤ ≤≤≤ ≤≤"
        LOCATE 5, 2: PRINT "≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤    ≤≤≤≤≤≤≤≤≤≤≤≤≤≤     ≤≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤   ≤≤≤    ≤≤≤≤≤≤≤"
        LOCATE 6, 2: PRINT "≤≤≤≤≤≤≤       ≤  ≤≤≤≤     ≤≤≤≤≤≤≤≤≤≤ ≤≤≤ ≤≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤ ≤≤≤≤≤≤≤≤  ≤≤≤≤≤≤"
        LOCATE 7, 2: PRINT "≤≤≤ ≤≤≤       ≤≤  ≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤    ≤   ≤≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤  ≤≤≤≤≤≤≤≤≤  ≤≤≤≤≤"
        LOCATE 8, 2: PRINT "≤≤≤ ≤≤≤       ≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤ ≤≤   ≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤  ≤≤≤≤≤≤≤≤≤≤≤      "
        LOCATE 9, 2: PRINT "    ≤≤≤≤          ≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤ ≤  ≤ ≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤ ≤≤   ≤≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 10, 2: PRINT " ≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤   ≤≤             ≤≤     ≤ ≤≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 11, 2: PRINT " ≤   ≤   ≤≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤≤≤≤ ≤≤≤≤≤≤≤ ≤≤ ≤≤≤≤≤ ≤≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 12, 2: PRINT "   ≤   ≤     ≤ ≤≤≤                ≤≤≤≤≤≤≤≤≤≤≤≤≤    ≤≤≤≤  ≤ ≤     ≤≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 13, 2: PRINT "≤≤≤≤≤≤≤≤≤≤ ≤   ≤≤≤ ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤   ≤≤≤   ≤ ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 14, 2: PRINT "        ≤≤ ≤≤≤≤≤≤≤           ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤   ≤≤≤≤≤ ≤≤≤≤≤ ≤ ≤≤   ≤≤≤≤≤≤≤≤≤≤≤ "
        LOCATE 15, 2: PRINT "           ≤≤≤≤≤≤≤≤≤         ≤≤≤≤≤≤≤         ≤       ≤≤≤≤  ≤ ≤  ≤     ≤≤≤≤≤≤≤ "
        LOCATE 16, 2: PRINT "        ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤         ≤≤≤≤≤≤≤≤≤≤≤≤≤≤≤   ≤≤≤≤≤≤         "
        haush% = 2: hausl% = 2: GOSUB haus: COLOR 15, 4: LOCATE 4, 4: PRINT "SHOP": COLOR , 10: LOCATE exith2%, exitl2%: PRINT " "
        haush% = 7: hausl% = 20: GOSUB haus: hausl% = 28: GOSUB haus: haush% = 11: hausl% = 72: GOSUB haus: haush% = 5: hausl% = 50: GOSUB haus: hutteh% = 2: huttel% = 37: GOSUB hutte
        COLOR 10: LOCATE 2, 71: PRINT "": LOCATE 3, 71: PRINT "": LOCATE 4, 72: PRINT "": LOCATE 15, 38: PRINT "": LOCATE 16, 38: PRINT ""
        LOCATE 14, 22: PRINT "": LOCATE 15, 22: PRINT "": LOCATE 14, 2: PRINT "": LOCATE 15, 2: PRINT ""
        LOCATE 16, 2: PRINT "": LOCATE 6, 9: PRINT "": LOCATE 7, 9: PRINT "": LOCATE 8, 9: PRINT "": LOCATE 4, 50: PRINT ""
        GOTO R

13      IF heldl% = 80 THEN heldl% = 2 ELSE IF heldh% = 0 THEN heldh% = 7 ELSE IF heldl% = 1 THEN heldl% = 79
        exith1% = 16: exitl1% = 1: level1% = 10: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 6: exitl2% = 50: level2% = 3: ret% = 13: land$ = "Upvillage"
        exith3% = 16: exitl3% = 80: level3% = 15: LOCATE exith3%, exitl3%:  PRINT CHR$(5)
        feindh1% = 7: feindl1% = 52: feindh2% = 13: feindl2% = 31:
        feindh3% = 10: feindl3% = 40:
        haush% = 2: hausl% = 53: GOSUB haus: hausl% = 47: GOSUB haus: hausl% = 41: GOSUB haus: hutteh% = 2: huttel% = 36: GOSUB hutte: huttel% = 60: GOSUB hutte
        COLOR 15, 6: LOCATE 4, 45: PRINT "--TURNIER--": COLOR 6, 10: LOCATE exith2%, exitl2%: PRINT " "
        LOCATE 7, 41: PRINT CHR$(186): LOCATE 7, 59: PRINT CHR$(186): LOCATE 8, 41: PRINT "»Õ ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕº"
        LOCATE 12, 2: PRINT "ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ": LOCATE 12, 35: PRINT CHR$(187): LOCATE 13, 35: PRINT CHR$(186): LOCATE 14, 35: PRINT CHR$(186): LOCATE 15, 35: PRINT CHR$(186)
        LOCATE 16, 35: PRINT CHR$(186): FOR wiederh% = 12 TO 15: FOR wiederh1% = 49 TO 63
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178): NEXT wiederh1%: NEXT wiederh%
        COLOR 8: LOCATE 7, 53: PRINT "Ò Ò Ò": haush% = 3: hausl% = 3: GOSUB haus: hausl% = 14: GOSUB haus: schlossh% = 12: schlossl% = 66: GOSUB schloss
        COLOR 10: FOR wiederh% = 2 TO 5: FOR wiederh1% = 70 TO 79
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        FOR wiederh% = 13 TO 16: FOR wiederh1% = 11 TO 22
        LOCATE wiederh%, wiederh1%: PRINT CHR$(34): NEXT wiederh1%: NEXT wiederh%
        LOCATE 15, 30: PRINT CHR$(5)
        seeh% = 3: seel% = 23: GOSUB see: seel% = 26: seeh% = 6: GOSUB see: haush% = 8: hausl% = 28: GOSUB haus
        steinh% = 13: steinl% = 4: GOSUB stein: seeh% = 14: seel% = 26: GOSUB see
        haush% = 11: hausl% = 40: GOSUB haus: turmh% = 9: turml% = 3: GOSUB turm: turml% = 68: turmh% = 8: GOSUB turm
        GOTO R

14      IF heldh% = 1 THEN heldh% = 16 ELSE IF heldh% = 0 THEN heldh% = 6
        exith1% = 17: exitl1% = 79: level1% = 11: LOCATE exith1%, exitl1%: PRINT " "
        exith2% = 5: exitl2% = 75: level2% = 3: ret% = 14: land$ = "St. Leon"
        exith3% = 1: exitl3% = 2: level3% = 16: COLOR 10: LOCATE exith3%, exitl3%: PRINT CHR$(5)
        feindh1% = 12: feindl1% = 23: feindh2% = 10: feindl2% = 79:
        feindh3% = 5: feindl3% = 10: feindh4% = 8: feindl4% = 75:
        FOR wiederh% = 1 TO 100: RANDOMIZE TIMER: hohe% = INT(RND * 10) + 2: lange% = INT(RND * 30) + 50
        LOCATE hohe%, lange%: PRINT CHR$(34): NEXT wiederh%
        COLOR 10, 6: LOCATE 2, 71: PRINT CHR$(186): LOCATE 3, 71: PRINT CHR$(186): LOCATE 4, 71: PRINT CHR$(186)
        LOCATE 5, 71: PRINT "»ÕÕÕÕÕÕÕÕ": COLOR 7: FOR wiederh% = 2 TO 4: FOR wiederh1% = 72 TO 79: LOCATE wiederh%, wiederh1%: PRINT CHR$(219)
        NEXT wiederh1%: NEXT wiederh%: COLOR 6, 7: LOCATE 3, 73: PRINT "WEISER"
        COLOR 10, 10: LOCATE exith2%, exitl2%: PRINT " ": LOCATE 6, 73: PRINT CHR$(5); "   "; CHR$(5): LOCATE 15, 65: PRINT CHR$(5)
        FOR wiederh% = 12 TO 16: FOR wiederh1% = 2 TO 10
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        schlossh% = 2: schlossl% = 3: GOSUB schloss: FOR wiederh% = 7 TO 16
        LOCATE wiederh%, 14: PRINT CHR$(219): NEXT wiederh%: LOCATE 12, 14: PRINT " "
        seeh% = 8: seel% = 3: GOSUB see: schlossh% = 11: schlossl% = 65: GOSUB schloss
        FOR hutteh% = 2 TO 15 STEP 4: FOR huttel% = 17 TO 45 STEP 8: GOSUB hutte: NEXT huttel%: NEXT hutteh%
        seeh% = 3: seel% = 48: GOSUB see: seel% = 53: GOSUB see
        COLOR 6: FOR wiederh% = 13 TO 16: FOR wiederh1% = 48 TO 64
        LOCATE wiederh%, wiederh1%: PRINT CHR$(178): NEXT wiederh1%: NEXT wiederh%
        GOTO R

15
        IF heldl% = 80 THEN heldl% = 2 ELSE IF heldh% = 0 THEN heldh% = 8
        exith1% = 16: exitl1% = 1: level1% = 13: COLOR 10: LOCATE exith1%, exitl1%: PRINT CHR$(5)
        exith2% = 16: exitl2% = 80: level2% = 17: LOCATE exith2%, exitl2%: PRINT CHR$(5)
        exith3% = 7: exitl3% = 56: level3% = 3: ret% = 15: land$ = "Grandwall"
        feindh1% = 11: feindl1% = 16: feindh2% = 4: feindl2% = 6
        feindh3% = 8: feindl3% = 30: feindh4% = 13: feindl4% = 40
        schlossh% = 2: schlossl% = 2: GOSUB schloss: schlossh% = 11: GOSUB schloss
        FOR wiederh% = 2 TO 16: LOCATE 9, wiederh%: PRINT CHR$(220): NEXT wiederh%
        turmh% = 7: turml% = 16: GOSUB turm: FOR wiederh% = 10 TO 16: COLOR 8
        LOCATE wiederh%, 19: PRINT CHR$(219): NEXT wiederh%
        COLOR 6: LOCATE 9, 9: PRINT CHR$(8)
        schlossh% = 3: schlossl% = 22: GOSUB schloss: FOR wiederh% = 2 TO 9
        LOCATE wiederh%, 35: PRINT CHR$(219): NEXT wiederh%
        FOR wiederh% = 20 TO 34: LOCATE 9, wiederh%: PRINT CHR$(220): NEXT wiederh%
        COLOR 6: LOCATE 9, 32: PRINT CHR$(8): seeh% = 11: seel% = 27: GOSUB see: turmh% = 13: turml% = 22: GOSUB turm
        steinh% = 10: steinl% = 34: GOSUB stein: hutteh% = 13: huttel% = 30: GOSUB hutte
        COLOR 8: FOR wiederh% = 2 TO 16: LOCATE wiederh%, 41: PRINT CHR$(219): NEXT wiederh%
        COLOR 10: FOR wiederh% = 2 TO 8: FOR wiederh1% = 36 TO 40
        LOCATE wiederh%, wiederh1%: PRINT CHR$(5): NEXT wiederh1%: NEXT wiederh%
        COLOR 6: LOCATE 13, 41: PRINT CHR$(8): schlossh% = 11: schlossl% = 43: GOSUB schloss
        haush% = 3: FOR hausl% = 45 TO 72 STEP 8: GOSUB haus: NEXT hausl%: COLOR 15, 4: LOCATE 5, 55: PRINT "SHOP"
        COLOR 6, 10: LOCATE 7, 56: PRINT " ": FOR wiederh% = 42 TO 79: LOCATE 9, wiederh%: PRINT CHR$(205): NEXT wiederh%: LOCATE 9, 50: PRINT " "
        FOR wiederh% = 12 TO 16: FOR wiederh1% = 60 TO 79: LOCATE wiederh%, wiederh1%: IF wiederh1% = 79 THEN PRINT CHR$(176) ELSE PRINT CHR$(178)
        NEXT wiederh1%: NEXT wiederh%
        COLOR 10: FOR wiederh% = 42 TO 79: LOCATE 2, wiederh%: PRINT CHR$(5): NEXT wiederh%
        GOTO R

haus:
        COLOR 6, 15: dach$ = "€€€€€€"
        LOCATE haush%, hausl%: PRINT "∫": LOCATE haush% + 1, hausl%: PRINT "∫"
        LOCATE haush% + 2, hausl%: PRINT "∫": LOCATE haush% + 3, hausl%: PRINT "∫"
        LOCATE haush% + 4, hausl%: PRINT "»ÕÕ ÕÕÕ": COLOR 0: LOCATE haush% + 4, hausl% + 3: PRINT CHR$(219)
        COLOR 4, 10: LOCATE haush%, hausl% + 1: PRINT dach$: LOCATE haush% + 1, hausl% + 1: PRINT dach$
        LOCATE haush% + 2, hausl% + 1: PRINT dach$: LOCATE haush% + 2, hausl% + 1: PRINT dach$
        LOCATE haush% + 3, hausl% + 1: PRINT dach$: RETURN

hutte:
        COLOR 6, 15: LOCATE hutteh%, huttel%: PRINT "∫": LOCATE hutteh% + 1, huttel%: PRINT "∫": LOCATE hutteh% + 2, huttel%: PRINT "»ÕÕ ÕÕ"
        COLOR 6, 10: LOCATE hutteh%, huttel% + 1: PRINT "€€€€€": LOCATE hutteh% + 1, huttel% + 1: PRINT "€€€€€": COLOR 0: LOCATE hutteh% + 2, huttel% + 3: PRINT CHR$(219)
        RETURN

see:
        COLOR 1, 10: LOCATE seeh%, seel%: PRINT "‹€€‹€ﬂ‹": LOCATE seeh% + 1, seel% + 1: PRINT "ﬂﬂﬂ"
        RETURN

turm:
        COLOR 4: LOCATE turmh%, turml%: PRINT "€‹€‹€": COLOR 8, 4: LOCATE turmh% + 1, turml% + 1: PRINT "‹‹‹"
        COLOR 8, 10: LOCATE turmh% + 2, turml% + 1: PRINT "€€€": COLOR 0: LOCATE turmh% + 2, turml% + 2: PRINT CHR$(219)
        RETURN

stein:
        COLOR 8, 10: LOCATE steinh%, steinl%: PRINT "‹€€‹€‹": LOCATE steinh% + 1, steinl% + 1: PRINT "ﬂﬂﬂﬂ"
        RETURN

schloss:

        COLOR 4, 10: LOCATE schlossh%, schlossl%: PRINT "‹€€‹     ‹€€‹"
        COLOR 8: LOCATE schlossh% + 1, schlossl% + 1: PRINT "€€ÕÕÕÕÕÕÕ€€"
        LOCATE schlossh% + 2, schlossl% + 1: PRINT "∫         ∫"
        COLOR 4: LOCATE schlossh% + 3, schlossl%: PRINT "‹€€‹     ‹€€‹"
        COLOR 8: LOCATE schlossh% + 4, schlossl% + 1: PRINT "€€ÕÕÕ ÕÕÕ€€"
        RETURN
       
R: COLOR , 10: END SUB

SUB Rahmen
        VIEW PRINT 1 TO 25
        baum$ = ""
        COLOR 10, 10
        PRINT baum$
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6)
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6)
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6)
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6)
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT CHR$(6); SPACE$(78); CHR$(6):
        PRINT CHR$(6); SPACE$(78); CHR$(6): PRINT baum$
        COLOR 15, 0: LOCATE 19, 2: PRINT "Lebenspunkte:"
        LOCATE 20, 2: PRINT "Gold: $": LOCATE 21, 2: PRINT "Punkte:"
        LOCATE 22, 2: PRINT "Pfeile:": LOCATE 23, 2: PRINT "Richtung:"
        LOCATE 19, 25: PRINT "Kraft:": LOCATE 20, 25: PRINT "Essen:"
        LOCATE 21, 25: PRINT "Ort:": LOCATE 22, 25: PRINT "Perlen:"
        LOCATE 23, 25: PRINT "Besitz:"
        COLOR 1: LOCATE 18, 1: PRINT "ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÀÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ"
        LOCATE 19, 45: PRINT "∫": LOCATE 20, 45: PRINT "∫": LOCATE 21, 45: PRINT "∫": LOCATE 22, 45: PRINT "∫": LOCATE 23, 45: PRINT "∫"
                 LOCATE 24, 1: PRINT "ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ ÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕÕ"
        COLOR 11: LOCATE 19, 47: PRINT "[SPACE] = Schwert [ENTER] = Pfeil"
        LOCATE 20, 47: PRINT "    [C] = Camp      [F10] = Ende"
        LOCATE 22, 47: PRINT "Datum: "; DATE$
        LOCATE 23, 47: PRINT "Zeit :"
        COLOR 10, 10
        
END SUB

SUB Schwert (heldh%, heldl%, SPEED)
        COLOR 8
a:      DO: LOOP UNTIL INKEY$ = "": IF heldl% - 1 = 0 THEN GOTO b ELSE ort% = SCREEN(heldh%, heldl% - 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4 AND ort% <> 2 AND ort%  _
<> 5 THEN GOTO b
        LOCATE heldh%, heldl% - 1: PRINT CHR$(196): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh%, heldl% - 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
b:      DO: LOOP UNTIL INKEY$ = "": IF heldl% - 1 = 0 OR heldh% + 1 = 18 THEN GOTO c ELSE ort% = SCREEN(heldh% + 1, heldl% - 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4  _
AND ort% <> 2 AND ort% <> 5 THEN GOTO c
        LOCATE heldh% + 1, heldl% - 1: PRINT CHR$(47): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% + 1, heldl% - 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
c:      DO: LOOP UNTIL INKEY$ = "": IF heldh% + 1 = 18 THEN GOTO d ELSE ort% = SCREEN(heldh% + 1, heldl%): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 173 AND ort% <> 24 AND ort% <> 32 AND ort% <> 2 AND ort% <> 3 AND ort% <> 4 AND ort%  _
<> 5 THEN GOTO d
        LOCATE heldh% + 1, heldl%: PRINT CHR$(179): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% + 1, heldl%: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
d:      DO: LOOP UNTIL INKEY$ = "": IF heldh% + 1 = 18 OR heldl% + 1 = 81 THEN GOTO e ELSE ort% = SCREEN(heldh% + 1, heldl% + 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4  _
AND ort% <> 2 AND ort% <> 5 THEN GOTO e
        LOCATE heldh% + 1, heldl% + 1: PRINT CHR$(92): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% + 1, heldl% + 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
e:      DO: LOOP UNTIL INKEY$ = "": IF heldl% + 1 = 81 THEN GOTO F ELSE ort% = SCREEN(heldh%, heldl% + 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 173 AND ort% <> 24 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4 AND ort% <> 2 AND ort%  _
<> 5 THEN GOTO F
        LOCATE heldh%, heldl% + 1: PRINT CHR$(196): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh%, heldl% + 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
F:      DO: LOOP UNTIL INKEY$ = "": IF heldl% + 1 = 81 OR heldh% - 1 = 0 THEN GOTO g ELSE ort% = SCREEN(heldh% - 1, heldl% + 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4  _
AND ort% <> 2 AND ort% <> 5 THEN GOTO g
        LOCATE heldh% - 1, heldl% + 1: PRINT CHR$(47): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% - 1, heldl% + 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
g:      DO: LOOP UNTIL INKEY$ = "": IF heldh% - 1 = 0 THEN GOTO h ELSE ort% = SCREEN(heldh% - 1, heldl%): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 173 AND ort% <> 24 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4 AND ort% <> 2 AND ort%  _
<> 5 THEN GOTO h
        LOCATE heldh% - 1, heldl%: PRINT CHR$(179): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% - 1, heldl%: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
h:      DO: LOOP UNTIL INKEY$ = "": IF heldh% - 1 = 0 OR heldl% - 1 = 0 THEN GOTO i ELSE ort% = SCREEN(heldh% - 1, heldl% - 1): IF ort% <> 43 AND ort% <> 250 AND ort% <> 34 AND ort% <> 24 AND ort% <> 173 AND ort% <> 32 AND ort% <> 3 AND ort% <> 4  _
AND ort% <> 2 AND ort% <> 5 THEN GOTO i
        LOCATE heldh% - 1, heldl% - 1: PRINT CHR$(92): FOR a = 1 TO FIX(SPEED / 3): NEXT a: LOCATE heldh% - 1, heldl% - 1: IF ort% = 5 THEN GOSUB bonus ELSE PRINT " "
        GOTO i

bonus:
        SOUND 200, .5
        RANDOMIZE TIMER: bonus% = INT(RND * 50) + 1
        IF bonus% > 0 AND bonus% < 10 THEN COLOR 14: PRINT CHR$(4)
        IF bonus% = 10 THEN COLOR 6: PRINT CHR$(173)
        IF bonus% = 11 THEN COLOR 4: PRINT CHR$(3)
        IF bonus% = 12 THEN COLOR 6: PRINT CHR$(24)
        IF bonus% = 13 THEN COLOR 15: PRINT CHR$(250)
        IF bonus% = 14 THEN IF INT(RND * 3) = 1 THEN COLOR 4, 15: PRINT CHR$(43) ELSE PRINT " "
        IF bonus% > 14 THEN PRINT " "
        COLOR 8, 10: RETURN

i:      END SUB

SUB Start (stufe%)

        CLS : COLOR 15: LOCATE 13, 20: PRINT "PrÑsentiert: ISLAND OF SHADDOWS"
        DO: FOR wiederh% = 1 TO 15
        COLOR wiederh%
        LOCATE 10, 30: PRINT "DANIELGAMES"
        IF zahlen% = 30 THEN GOSUB strich ELSE zahlen% = zahlen% + 1
        NEXT wiederh%
        LOOP WHILE INKEY$ = "": FOR wiederh% = 1 TO 20: LOCATE 24, 1: PRINT
        SOUND 50 * wiederh%, .3: FOR a = 1 TO 700: NEXT a: NEXT wiederh%
        COLOR 15: LOCATE 10, 30: PRINT "Schwierigkeitsstufe:"
        LOCATE 12, 36: PRINT "Einfach": LOCATE 13, 36: PRINT "Normal": LOCATE 14, 36: PRINT "Schwer"
        sp% = 1: GOSUB ho
        PLAY "p4mbo2l10ccdo1bo2ccp8l16ccc": DO
        COLOR 15, 1: LOCATE 12 + sp%, 35: PRINT stufe$
        SELECT CASE INKEY$
        CASE CHR$(0) + "H": COLOR 15, 0: LOCATE 12 + sp%, 35: PRINT stufe$: sp% = sp% - 1: GOSUB ho
        CASE CHR$(0) + "P": COLOR 15, 0: LOCATE 12 + sp%, 35: PRINT stufe$: sp% = sp% + 1: GOSUB ho
        CASE CHR$(13): COLOR , 0: GOTO Z
        END SELECT: LOOP
ho:     IF sp% < 0 THEN sp% = 2 ELSE IF sp% > 2 THEN sp% = 0
        IF sp% = 0 THEN stufe$ = " Einfach ": stufe% = 3
        IF sp% = 1 THEN stufe$ = " Normal  ": stufe% = 4
        IF sp% = 2 THEN stufe$ = " Schwer  ": stufe% = 5
        RETURN

strich:
        zahlen% = 0: IF lange% = 33 THEN RETURN ELSE lange% = lange% + 1
        COLOR 4: LOCATE 14, lange% + 18: PRINT CHR$(205)
        RETURN
       
Z: END SUB

SUB weiser (geld%, besitz$, stufe%, lpunkte%)

        DO: LOOP UNTIL INKEY$ = "": GOSUB titel: SELECT CASE stufe%
        CASE 3: vers% = 15: CASE 4: vers% = 10: CASE 5: vers% = 5
        END SELECT: stufew% = 6
        FOR wiederh% = 1 TO LEN(besitz$)
        IF MID$(besitz$, wiederh%, 1) = "G" THEN PRINT "NEIN, NEIN! Ihr hast meine Weisheit schon in Frage gestellt. Entfernt Euch!": SLEEP: GOTO X
        NEXT wiederh%
        IF geld% < 20 THEN PRINT "Tut mir leid, ohne Cash lÑuft bei mir auch nichts.": SLEEP: GOTO X
        PRINT "Ihr seid also gekommen, um mein Land Euch anzueignen. Ich werde aber mein "
        LOCATE 5, 3: PRINT "Land aber nur einem WÅrdigen vermachen. Deshalb werde ich mir eine Zahl"
        LOCATE 6, 3: PRINT "von 1 - 999 merken, und du hast"; vers%; "Versuche, diese Zahl zu erraten. Ich werde"
        LOCATE 7, 3: PRINT "Euch nur sagen, ob sie zu hoch oder zu niederig ist. Mit einer GebÅhr von"
        LOCATE 8, 3, 1: PRINT "$ 20 (Auch Weise mÅssen von etwas leben!) dÅrft Ihr es versuchen. (J/N) ";
        DO: SELECT CASE INKEY$
        CASE CHR$(27), "N", "n": LOCATE 1, 1, 0: GOTO X
        CASE CHR$(13), "J", "j": GOSUB titel: EXIT DO
        END SELECT: LOOP
        geld% = geld% - 20
        LOCATE 4, 3, 0: PRINT "So sei es: ich denke mir eine Zahl... "; : SLEEP 1: PRINT "OK"
        RANDOMIZE TIMER: weiszahl% = INT(RND * 999) + 1
        DO: DO: LOCATE stufew%, 1: PRINT SPACE$(80): LOCATE stufew% + 1, 1: PRINT SPACE$(80)
        LOCATE stufew% + 2, 1: PRINT SPACE$(80): LOCATE stufew% + 3, 1: PRINT SPACE$(80)
        LOCATE stufew%, 3: INPUT "", zahl$
        LOOP UNTIL VAL(zahl$) > 0 AND VAL(zahl$) < 1000
        zahl% = VAL(zahl$): LOCATE stufew%, 20
        IF zahl% = weiszahl% THEN PRINT "Gratuliere!": besitz$ = besitz$ + "G": SLEEP: GOTO X
        IF zahl% < weiszahl% THEN PRINT "Zu klein." ELSE PRINT "Zu hoch."
        stufew% = stufew% + 1
        IF wiederh% = vers% - 1 THEN BEEP: lpunkte% = lpunkte% - 1: GOTO X ELSE wiederh% = wiederh% + 1
        LOOP
          
titel:
        CLS : COLOR 0, 6: LOCATE 2, 34, 0: PRINT " *WEISER* "
        COLOR 7, 0: LOCATE 4, 3: RETURN

X: DO: LOOP UNTIL INKEY$ = "": END SUB

