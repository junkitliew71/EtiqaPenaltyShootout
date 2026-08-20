import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const { width, height } = Dimensions.get("window");
const COLORS = {
  primary: "#EFBF43",
  background: "#FFFFFF",
  text: "#000000",
  border: "#E0E0E0",
};

export default function WorldCupShootout() {
  const router = useRouter();

  // Game loop state
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(2);
  const [difficulty, setDifficulty] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [matchMessage, setMatchMessage] = useState("");
  const [isRulesVisible, setIsRulesVisible] = useState(false);

  // Ticket and arcade state
  const [hasStarted, setHasStarted] = useState(false);
  const [tickets, setTickets] = useState(0);
  const [isTipModalVisible, setIsTipModalVisible] = useState(false);
  const [tipClaimedToday, setTipClaimedToday] = useState(false);

  // The physics engine's dedicated tracker
  const currentDifficulty = useSharedValue(1);

  // Goal keeper and goal logic
  const keeperX = useSharedValue(0);
  const patrolRange = width * 0.24;
  const goalScale = useSharedValue(1.0);
  const goalTranslateY = useSharedValue(0);

  // Hitbox logic
  const currentVisualScale = 1.0 - (difficulty - 1) * 0.1;
  const debugFrontLine = -320;
  const debugBackLine = debugFrontLine - 160 * currentVisualScale;
  const debugHalfWidth = width * 0.32 * currentVisualScale;

  useEffect(() => {
    const loadUserData = async () => {
      const user = await AsyncStorage.getItem("currentUser");
      if (!user) return;

      const profileStr = await AsyncStorage.getItem(`userProfile_${user}`);
      if (!profileStr) return;

      const profile = JSON.parse(profileStr);
      const today = new Date().toDateString();

      if (profile.lastPlayedDate !== today) {
        profile.tickets = 3;
        profile.lastPlayedDate = today;
        profile.tipClaimedDate = null;
        await AsyncStorage.setItem(
          `userProfile_${user}`,
          JSON.stringify(profile),
        );
      }

      setTickets(profile.tickets !== undefined ? profile.tickets : 3);
      setTipClaimedToday(profile.tipClaimedDate === today);
    };
    loadUserData();
  }, []);

  // ticket logic
  const handleStartMatch = async () => {
    if (tickets > 0) {
      const newTicketCount = tickets - 1;
      setTickets(newTicketCount);
      setHasStarted(true);

      const user = await AsyncStorage.getItem("currentUser");
      const profileStr = await AsyncStorage.getItem(`userProfile_${user}`);
      const profile = JSON.parse(profileStr);
      profile.tickets = newTicketCount;
      await AsyncStorage.setItem(
        `userProfile_${user}`,
        JSON.stringify(profile),
      );
    } else {
      if (!tipClaimedToday) setIsTipModalVisible(true);
      else
        Alert.alert(
          "Out of Energy!",
          "You have used all your tickets. Check back tomorrow!",
        );
    }
  };

  const claimTipTicket = async () => {
    const today = new Date().toDateString();
    const newTicketCount = tickets + 1;
    setTickets(newTicketCount);
    setTipClaimedToday(true);
    setIsTipModalVisible(false);

    const user = await AsyncStorage.getItem("currentUser");
    const profileStr = await AsyncStorage.getItem(`userProfile_${user}`);
    const profile = JSON.parse(profileStr);
    profile.tickets = newTicketCount;
    profile.tipClaimedDate = today;
    await AsyncStorage.setItem(`userProfile_${user}`, JSON.stringify(profile));

    Alert.alert("Bonus Ticket Earned!", "You're ready to play. Good luck!");
  };

  const handleDevSkipDay = async () => {
    const user = await AsyncStorage.getItem("currentUser");
    if (!user) return;
    const profileStr = await AsyncStorage.getItem(`userProfile_${user}`);
    const profile = JSON.parse(profileStr);

    profile.tickets = 3;
    profile.lastPlayedDate = "DEV_RESET_DATE";
    profile.tipClaimedDate = null;
    await AsyncStorage.setItem(`userProfile_${user}`, JSON.stringify(profile));

    setTickets(3);
    setTipClaimedToday(false);
    Alert.alert(
      "Dev Cheat Activated",
      "Time skipped forward 24 hours. Tickets reset to 3!",
    );
  };

  useEffect(() => {
    let isActive = true;

    const newScale = 1.0 - (difficulty - 1) * 0.1;
    const newY = (difficulty - 1) * 10;

    goalScale.value = withTiming(newScale, {
      duration: 800,
      easing: Easing.out(Easing.quad),
    });
    goalTranslateY.value = withTiming(newY, {
      duration: 800,
      easing: Easing.out(Easing.quad),
    });

    const moveKeeperRandomly = () => {
      // Stop the gk from moving if game ends, resets, OR hasn't started!
      if (!isActive || gameOver || !hasStarted) return;

      const randomX = Math.random() * (patrolRange * 2) - patrolRange;

      const minDuration = Math.max(200, 800 - difficulty * 120);
      const maxDuration = Math.max(300, 1600 - difficulty * 250);
      const randomDuration =
        Math.random() * (maxDuration - minDuration) + minDuration;

      keeperX.value = withTiming(
        randomX,
        { duration: randomDuration, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished && isActive) {
            runOnJS(moveKeeperRandomly)();
          }
        },
      );
    };

    if (hasStarted) moveKeeperRandomly();

    return () => {
      isActive = false;
    };
  }, [difficulty, gameOver, hasStarted]);

  const animatedGoalBoxStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateY: goalTranslateY.value },
        { scale: goalScale.value },
      ],
    };
  });

  const animatedKeeperStyle = useAnimatedStyle(() => {
    return { transform: [{ translateX: keeperX.value }] };
  });

  // ball and spin logic
  const ballX = useSharedValue(0);
  const ballY = useSharedValue(0);
  const ballScale = useSharedValue(1);
  const ballRotation = useSharedValue(0);
  const isKicking = useSharedValue(false);
  const spinCharge = useSharedValue(0);
  const prevX = useSharedValue(0);
  const prevY = useSharedValue(0);

  const resetBall = () => {
    ballX.value = withSpring(0);
    ballY.value = withSpring(0);
    ballScale.value = withSpring(1);
    ballRotation.value = 0;
    spinCharge.value = 0;
    setMatchMessage("");
    setTimeout(() => {
      isKicking.value = false;
    }, 300);
  };

  // auto save logic
  const autoSaveToUserDatabase = async (finalScore) => {
    try {
      const username = await AsyncStorage.getItem("currentUser");
      if (!username) return;

      const profileStr = await AsyncStorage.getItem(`userProfile_${username}`);
      if (!profileStr) return;

      const profile = JSON.parse(profileStr);
      profile.totalPoints += finalScore;

      await AsyncStorage.setItem(
        `userProfile_${username}`,
        JSON.stringify(profile),
      );
      console.log(`Saved ${finalScore} points to ${username}.`);

      if (finalScore > 0) {
        const googleAppScriptURL =
          "https://script.google.com/macros/s/AKfycbzjp5M4dsNu68eyL68vyW-Qf_JzbPDXK4cP2bKQeVvWT6U7CzPqeSflgCvU5Ga6RB5x/exec";
        // Replace this URL to get the logs
        fetch(googleAppScriptURL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "activity",
            username: username,
            activityType: "Played World Cup Shootout",
            pointsEarned: finalScore,
            newTotalBalance: profile.totalPoints,
          }),
        }).catch((err) => console.log("Silent activity log failed: ", err));
      }
    } catch (e) {
      console.log("Save error: ", e);
    }
  };

  // game rules logic
  const handleShotResult = (result, finalY) => {
    let isGameEnding = false;
    let finalScore = score;

    if (result === "GOAL!!!") {
      finalScore = Math.min(score + 50, 500);
      setScore(finalScore);

      if (finalScore >= 500) {
        setMatchMessage("CHAMPION!");
        setGameOver(true);
        isGameEnding = true;
        autoSaveToUserDatabase(finalScore);
      } else {
        setMatchMessage("GOAL!!!");
        setDifficulty((prev) => {
          const nextLevel = Math.min(prev + 1, 5);
          currentDifficulty.value = nextLevel;
          return nextLevel;
        });
      }
    } else {
      setMatchMessage(`${result}`);
      const newLives = lives - 1;
      setLives(newLives);

      if (newLives <= 0) {
        setGameOver(true);
        isGameEnding = true;
        if (finalScore > 0) autoSaveToUserDatabase(finalScore);
      }
    }

    if (!isGameEnding) {
      setTimeout(() => {
        runOnJS(resetBall)();
      }, 1500);
    }
  };

  const evaluateShot = (
    finalBallX,
    finalBallY,
    currentKeeperX,
    currentVisualScale,
  ) => {
    const goalHalfWidth = width * 0.32 * currentVisualScale;
    const isWithinGoalX =
      finalBallX > -goalHalfWidth && finalBallX < goalHalfWidth;

    const requiredDepth = -300;
    const backOfNet = requiredDepth - 160 * currentVisualScale;
    const reachedGoalLine =
      finalBallY <= requiredDepth && finalBallY >= backOfNet;

    const keeperSaveRadius = 50 * currentVisualScale;
    const isSaved = Math.abs(finalBallX - currentKeeperX) < keeperSaveRadius;

    let result = "";
    if (finalBallY > requiredDepth) result = "FELL SHORT!";
    else if (finalBallY < backOfNet) result = "OVER THE NET!";
    else if (!isWithinGoalX) result = "WIDE MISS!";
    else if (isSaved) result = "SAVED!";
    else result = "GOAL!!!";

    handleShotResult(result, finalBallY);
  };

  // swipe gesture logic
  const kickGesture = Gesture.Pan()
    .onBegin(() => {
      if (!hasStarted || isKicking.value === true || gameOver) return;
      prevX.value = 0;
      prevY.value = 0;
      spinCharge.value = 0;
    })
    .onUpdate((event) => {
      if (!hasStarted || isKicking.value === true || gameOver) return;
      ballX.value = event.translationX;
      ballY.value = event.translationY;
      const deltaX = event.translationX - prevX.value;
      const deltaY = event.translationY - prevY.value;
      const distanceMoved = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      if (event.translationY > -100) {
        spinCharge.value = Math.min(spinCharge.value + distanceMoved, 1000);
        ballRotation.value += distanceMoved * 0.15;
      }
      prevX.value = event.translationX;
      prevY.value = event.translationY;
    })
    .onEnd((event) => {
      if (!hasStarted || isKicking.value === true || gameOver) return;

      if (event.velocityY < -500) {
        isKicking.value = true;

        const swipeSpeed = Math.abs(event.velocityY);
        const clampedSpeed = Math.min(Math.max(swipeSpeed, 500), 3200);
        const distanceModifier = clampedSpeed * 0.13;
        const apexY = -distanceModifier;
        const landingY = -(distanceModifier * 0.75);
        const finalScale = Math.max(0.15, 1 - distanceModifier / height);
        const totalDuration = 850;

        const horizontalMomentum = event.velocityX * 0.08;
        const clampedHorizontalMomentum = Math.min(
          Math.max(horizontalMomentum, -120),
          120,
        );
        const targetX = event.translationX + clampedHorizontalMomentum;

        const hasEnoughSpin = spinCharge.value > 300;
        const isSideThrow = Math.abs(event.velocityX) > 250;
        const isCurveball = hasEnoughSpin && isSideThrow;

        if (isCurveball) {
          const hookDirection = event.velocityX > 0 ? -1 : 1;
          const finalHookX = targetX + 80 * hookDirection;
          const initialBulgeX = targetX + 15 * (event.velocityX > 0 ? 1 : -1);

          ballX.value = withSequence(
            withTiming(initialBulgeX, {
              duration: totalDuration * 0.4,
              easing: Easing.out(Easing.ease),
            }),
            withTiming(finalHookX, {
              duration: totalDuration * 0.6,
              easing: Easing.inOut(Easing.quad),
            }),
          );
        } else {
          ballX.value = withTiming(targetX, {
            duration: totalDuration,
            easing: Easing.out(Easing.quad),
          });
        }

        ballScale.value = withTiming(finalScale, {
          duration: totalDuration,
          easing: Easing.out(Easing.quad),
        });

        ballY.value = withSequence(
          withTiming(apexY, {
            duration: totalDuration * 0.6,
            easing: Easing.out(Easing.cubic),
          }),
          withTiming(
            landingY,
            { duration: totalDuration * 0.4, easing: Easing.in(Easing.quad) },
            (finished) => {
              if (finished) {
                runOnJS(evaluateShot)(
                  ballX.value,
                  landingY,
                  keeperX.value,
                  goalScale.value,
                );
              }
            },
          ),
        );
      } else {
        runOnJS(resetBall)();
      }
    });

  const animatedBallStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: ballX.value },
        { translateY: ballY.value },
        { scale: ballScale.value },
        { rotate: `${ballRotation.value}rad` },
      ],
    };
  });

  const restartGame = () => {
    setScore(0);
    setLives(2);
    setDifficulty(1);
    currentDifficulty.value = 1;
    setGameOver(false);
    setHasStarted(false); 
    resetBall();
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <Image
          source={require("../assets/images/stadium_bg.png")}
          style={styles.backgroundImage}
          resizeMode="cover"
        />

        {/* Arcade overlay */}
        {!hasStarted && !gameOver && (
          <View style={styles.startOverlay}>
            <TouchableOpacity
              style={styles.playButtonMain}
              onPress={handleStartMatch}
            >
              <Ionicons name="play" size={28} color="#000" />
              <Text style={styles.playButtonTextMain}>PLAY MATCH</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.hudContainer}>
          <View style={styles.hudLeft}>
            <View style={styles.iconRow}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => router.replace("/home")}
              >
                <Ionicons name="home" size={20} color="#000" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => router.push("/store")}
              >
                <Ionicons name="storefront" size={20} color="#000" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => setIsRulesVisible(true)}
              >
                <Ionicons name="information" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            {/* Ticket button */}
            <View style={styles.ticketRow}>
              <View style={styles.ticketPill}>
                <Ionicons name="ticket" size={16} color="#000" />
                <Text style={styles.ticketText}>{tickets}/3</Text>
              </View>

              {/* Dev button
              <TouchableOpacity
                style={styles.devButtonSmall}
                onPress={handleDevSkipDay}
              >
                <Ionicons name="time" size={14} color="#fff" />
                <Text style={styles.devTextSmall}>SKIP</Text>
              </TouchableOpacity> */}
            </View>
          </View>

          <View style={styles.hudRight}>
            <View style={[styles.hudPanel, { marginBottom: 10 }]}>
              <Text style={styles.hudText}>LIVES: {"⚽".repeat(lives)}</Text>
            </View>

            <View style={styles.hudPanel}>
              <Text style={styles.hudText}>SCORE: {score}</Text>
              <Text style={styles.hudText}>LVL: {difficulty}</Text>
            </View>
          </View>
        </View>

        <Animated.View style={[styles.goalBox, animatedGoalBoxStyle]}>
          <View style={styles.crossbar} />
          <View style={styles.postLeft} />
          <View style={styles.postRight} />
          <Animated.Image
            source={require("../assets/images/goalkeeper.png")}
            style={[styles.keeperImage, animatedKeeperStyle]}
            resizeMode="contain"
          />
        </Animated.View>

        {matchMessage !== "" && !gameOver && (
          <View style={styles.messageOverlay}>
            <Text style={styles.messageText}>{matchMessage}</Text>
          </View>
        )}

        {/* Visual hitbox debugger */}
        {/* FRONT OF NET (Green Line)  
        <View
          style={{
            position: "absolute",
            bottom: 40 + Math.abs(debugFrontLine),
            width: "100%",
            height: 3,
            backgroundColor: "#00FF00",
            zIndex: 100,
          }}
        />*/}

        {/* BACK OF NET (Orange Line)  
        <View
          style={{
            position: "absolute",
            bottom: 40 + Math.abs(debugBackLine),
            width: "100%",
            height: 3,
            backgroundColor: "#FFA500",
            zIndex: 100,
          }}
        />*/}

        {/* LEFT INNER POST (Pink Line)  
        <View
          style={{
            position: "absolute",
            bottom: 40 + Math.abs(debugFrontLine),
            left: width / 2 - debugHalfWidth,
            width: 3,
            height: 160 * currentVisualScale,
            backgroundColor: "#FF00FF",
            zIndex: 100,
          }}
        />*/}

        {/* RIGHT INNER POST (Pink Line)  
        <View
          style={{
            position: "absolute",
            bottom: 40 + Math.abs(debugFrontLine),
            left: width / 2 + debugHalfWidth,
            width: 3,
            height: 160 * currentVisualScale,
            backgroundColor: "#FF00FF",
            zIndex: 100,
          }}
        />*/}
        {/* ------------------------------ */}

        <GestureDetector gesture={kickGesture}>
          <Animated.Image
            source={require("../assets/images/soccerball.png")}
            style={[styles.ballImage, animatedBallStyle]}
            resizeMode="contain"
          />
        </GestureDetector>

        {/* Game Over Screen */}
        {gameOver && (
          <View style={styles.gameOverOverlay}>
            <Text style={styles.gameOverTitle}>
              {score >= 500 ? "VICTORY!" : "MATCH OVER"}
            </Text>

            <Text style={styles.gameOverScore}>FINAL SCORE: {score}</Text>
            <Text style={styles.gameOverSyncText}></Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => {
                restartGame();
                router.push("/store");
              }}
            >
              <Text style={styles.primaryButtonText}>VISIT REWARDS STORE</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={restartGame}
            >
              <Text style={styles.secondaryButtonText}>PLAY AGAIN</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Insurance tip modal */}
        <Modal
          visible={isTipModalVisible}
          animationType="fade"
          transparent={true}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.iconCircle}>
                <Ionicons name="bulb" size={40} color={COLORS.primary} />
              </View>
              <Text style={styles.modalTitle}>Out of Tickets!</Text>
              <Text style={styles.modalSubtitle}>
                Read today's financial tip to earn a bonus ticket.
              </Text>

              <View style={styles.tipBox}>
                <Text style={styles.tipHeader}>💡 Did you know?</Text>
                <Text style={styles.tipBody}>
                  Etiqa Motor Insurance includes free towing up to 200km. Never
                  get stranded on the highway again.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.claimButton}
                onPress={claimTipTicket}
              >
                <Text style={styles.claimButtonText}>Claim Bonus Ticket</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setIsTipModalVisible(false)}
                style={{ marginTop: 15 }}
              >
                <Text style={styles.cancelText}>Maybe Later</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Game rules modal */}
        {isRulesVisible && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>How to Play</Text>
                <TouchableOpacity onPress={() => setIsRulesVisible(false)}>
                  <Ionicons name="close" size={28} color="#000" />
                </TouchableOpacity>
              </View>

              <View style={styles.rulesContent}>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Swipe to Kick:</Text>{" "}
                  Swipe up to shoot. If you spin the ball, it will curve.
                </Text>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Score Goals:</Text> Get
                  the ball past the keeper and into the net to earn points.
                </Text>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Level Up:</Text> After
                  every goal, the level increases. The goal shrinks and the
                  keeper gets faster.
                </Text>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Lives:</Text> You have 2
                  lives. Miss a shot or get blocked, and you lose a life.
                </Text>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Rewards:</Text> Points
                  are automatically saved to your Etiqa account. Visit the Store
                  to redeem real rewards!
                </Text>
                <Text style={styles.ruleText}>
                  <Text style={{ fontWeight: "bold" }}>Tickets:</Text> You will
                  get 3 tickets per day to play the game. You can earn an extra
                  ticket after you ran out by reading one of our insurance tips!
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center" },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  hudContainer: {
    position: "absolute",
    top: 50,
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    zIndex: 20, 
    alignItems: "flex-start",
  },
  hudLeft: { flexDirection: "column" },
  hudRight: { flexDirection: "column" },
  iconRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  iconButton: {
    backgroundColor: "#EFBF43",
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },

  // Ticket style
  ticketRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  ticketPill: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "#fff",
  },
  ticketText: { color: "#000", fontWeight: "900", fontSize: 14, marginLeft: 5 },
  devButtonSmall: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,0,0,0.6)",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#ff4444",
  },
  devTextSmall: {
    color: "#fff",
    fontWeight: "bold",
    marginLeft: 4,
    fontSize: 10,
  },

  hudPanel: {
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#EFBF43",
  },
  hudText: { color: "#EFBF43", fontWeight: "bold", fontSize: 16 },

  // game start overlay style
  startOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
    zIndex: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  playButtonMain: {
    backgroundColor: COLORS.primary,
    width: 240,
    height: 70,
    borderRadius: 35,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  playButtonTextMain: {
    color: "#000",
    fontWeight: "900",
    fontSize: 22,
    marginLeft: 10,
  },

  goalBox: {
    position: "absolute",
    top: height * 0.38,
    width: width * 0.65,
    height: height * 0.18,
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 1,
  },
  crossbar: {
    position: "absolute",
    top: 0,
    width: "100%",
    height: 8,
    backgroundColor: "#FFFFFF",
  },
  postLeft: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 8,
    height: "100%",
    backgroundColor: "#FFFFFF",
  },
  postRight: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 8,
    height: "100%",
    backgroundColor: "#FFFFFF",
  },
  keeperImage: {
    position: "absolute",
    bottom: -40,
    width: 90,
    height: 120,
  },

  ballImage: {
    position: "absolute",
    bottom: 40,
    zIndex: 10,
    width: 60,
    height: 60,
  },

  messageOverlay: {
    position: "absolute",
    top: "40%",
    backgroundColor: "rgba(0,0,0,0.8)",
    padding: 20,
    borderRadius: 10,
    zIndex: 20,
    borderWidth: 2,
    borderColor: "#FDB913",
  },
  messageText: {
    color: "#FDB913",
    fontSize: 36,
    fontWeight: "900",
    fontStyle: "italic",
  },

  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.9)",
    zIndex: 100,
    justifyContent: "center",
    alignItems: "center",
  },
  gameOverTitle: {
    color: "#FFFFFF",
    fontSize: 48,
    fontWeight: "900",
    marginBottom: 10,
  },
  gameOverScore: {
    color: "#FDB913",
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 10,
  },
  gameOverSyncText: { color: "#fff", fontSize: 16, marginBottom: 40 },
  primaryButton: {
    backgroundColor: "#FDB913",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    marginBottom: 20,
    width: "80%",
    alignItems: "center",
  },
  primaryButtonText: { color: "#000000", fontSize: 18, fontWeight: "bold" },
  secondaryButton: {
    backgroundColor: "transparent",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    width: "80%",
    alignItems: "center",
  },
  secondaryButtonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "bold" },

  // modal and tip UI style
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 200,
  },
  modalContent: {
    width: "85%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#EFBF43",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    borderBottomWidth: 1,
    borderColor: "#eee",
    paddingBottom: 10,
    width: "100%",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#000",
    marginBottom: 5,
  },
  rulesContent: { marginTop: 10, width: "100%" },
  ruleText: { fontSize: 16, color: "#333", marginBottom: 15, lineHeight: 22 },

  // TIP MODAL SPECIFICS
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FFFEE0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    marginBottom: 20,
  },
  tipBox: {
    backgroundColor: "#f9f9f9",
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
    width: "100%",
  },
  tipHeader: {
    fontWeight: "bold",
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 5,
  },
  tipBody: { fontSize: 14, color: "#555", lineHeight: 20 },
  claimButton: {
    backgroundColor: COLORS.primary,
    width: "100%",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  claimButtonText: { color: COLORS.text, fontWeight: "bold", fontSize: 16 },
  cancelText: { color: "#888", textDecorationLine: "underline" },
});
