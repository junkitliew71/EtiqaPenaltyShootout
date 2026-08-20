import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Etiqa theme
const COLORS = {
  primary: "#EFBF43",
  background: "#FFFFFF",
  text: "#000000",
  border: "#E0E0E0",
};

// dummy rewards data
const REWARDS = [
  { id: "1", name: "RM5 Touch n Go eWallet Reload", cost: 5000, type: "Grab" },
  { id: "2", name: "RM10 Grab Voucher", cost: 10000, type: "Voucher" },
  { id: "3", name: "Exclusive Etiqa Umbrella", cost: 20000, type: "Merch" },
];

export default function RewardsStore() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState("");
  const [totalBalance, setTotalBalance] = useState(0);
  const [transactionHistory, setTransactionHistory] = useState([]); 
  const [isProcessingId, setIsProcessingId] = useState(null);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false); 

  useEffect(() => {
    const loadUserData = async () => {
      const user = await AsyncStorage.getItem("currentUser");
      if (!user) return;
      setCurrentUser(user);

      const profileStr = await AsyncStorage.getItem(`userProfile_${user}`);
      if (!profileStr) return;

      const profile = JSON.parse(profileStr);
      setTotalBalance(profile.totalPoints);
      // Load history if it exists, otherwise default to empty array
      setTransactionHistory(profile.history || []);
    };
    loadUserData();
  }, []);

  const handlePurchase = async (item) => {
    if (totalBalance < item.cost) {
      Alert.alert(
        "Not enough points!",
        `You need ${item.cost - totalBalance} more points for this item.`,
      );
      return;
    }

    Alert.alert(
      "Confirm Redemption",
      `Are you sure you want to spend ${item.cost} points on ${item.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Redeem", onPress: () => processRedemption(item) },
      ],
    );
  };

  const processRedemption = async (item) => {
    setIsProcessingId(item.id);
    const pointsBefore = totalBalance;
    const pointsAfter = totalBalance - item.cost;
    const timestampDate = new Date();

    try {
      //this sends Log to Google Sheets, replace with ur own url for logs
      const googleAppScriptURL =
        "https://script.google.com/macros/s/AKfycbzjp5M4dsNu68eyL68vyW-Qf_JzbPDXK4cP2bKQeVvWT6U7CzPqeSflgCvU5Ga6RB5x/exec"; // <--- KEEP YOUR URL HERE

      fetch(googleAppScriptURL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transaction",
          username: currentUser,
          itemName: item.name,
          pointsDeducted: item.cost,
          pointsBefore: pointsBefore,
          pointsAfter: pointsAfter,
          timestamp: timestampDate.toISOString(),
        }),
      }).catch((err) =>
        console.log("Google Sheet Log failed (non-fatal)", err),
      );

      //this creates a local receipt
      const newTransaction = {
        id: timestampDate.getTime().toString(),
        itemName: item.name,
        cost: item.cost,
        date:
          timestampDate.toLocaleDateString() +
          " " +
          timestampDate.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
      };

      //this updates the local async database
      const profileStr = await AsyncStorage.getItem(
        `userProfile_${currentUser}`,
      );
      const profile = JSON.parse(profileStr);

      profile.totalPoints = pointsAfter;
      profile.history = [newTransaction, ...(profile.history || [])]; 

      await AsyncStorage.setItem(
        `userProfile_${currentUser}`,
        JSON.stringify(profile),
      );

      setTotalBalance(pointsAfter);
      setTransactionHistory(profile.history);
      Alert.alert(
        "Success!",
        `You redeemed: ${item.name}. Please check your email!`,
      );
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not complete the transaction.");
    } finally {
      setIsProcessingId(null);
    }
  };

  return (
    <View style={styles.container}>
      {/* header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ marginRight: 15 }}
          >
            <Ionicons name="arrow-back" size={28} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Rewards Store</Text>
        </View>
      </View>

      {/* Balance card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Your Balance</Text>
        <View style={styles.coinRow}>
          <Text style={styles.balanceAmount}>{totalBalance} Points</Text>
        </View>

        <TouchableOpacity onPress={() => setIsHistoryModalVisible(true)}>
          <Text style={styles.historyLink}>View Transaction History</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Available Rewards</Text>

      {/* Rewards list */}
      <FlatList
        data={REWARDS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20 }}
        renderItem={({ item }) => (
          <View style={styles.rewardCard}>
            <View style={styles.rewardIconCircle}>
              <Ionicons
                name={
                  item.type === "Grab"
                    ? "phone-portrait-outline"
                    : item.type === "Voucher"
                      ? "ticket-outline"
                      : "umbrella-outline"
                }
                size={28}
                color="#aaa"
              />
            </View>
            <View style={{ flex: 1, paddingHorizontal: 15 }}>
              <Text style={styles.rewardName}>{item.name}</Text>
              <Text style={styles.rewardCost}>{item.cost} Points</Text>
            </View>
            <TouchableOpacity
              style={[
                styles.redeemBtn,
                totalBalance < item.cost && styles.redeemBtnDisabled,
              ]}
              onPress={() => handlePurchase(item)}
              disabled={isProcessingId === item.id}
            >
              {isProcessingId === item.id ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.redeemBtnText}>Redeem</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      />

      {/* transaction history modal */}
      <Modal
        visible={isHistoryModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsHistoryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Transaction History</Text>
              <TouchableOpacity onPress={() => setIsHistoryModalVisible(false)}>
                <Ionicons name="close" size={28} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            {transactionHistory.length === 0 ? (
              <View style={styles.emptyHistory}>
                <Ionicons name="receipt-outline" size={48} color="#ccc" />
                <Text style={{ color: "#888", marginTop: 10 }}>
                  No transactions yet.
                </Text>
              </View>
            ) : (
              <FlatList
                data={transactionHistory}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.historyItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyItemName}>
                        {item.itemName}
                      </Text>
                      <Text style={styles.historyItemDate}>{item.date}</Text>
                    </View>
                    <Text style={styles.historyItemCost}>-{item.cost} PTS</Text>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  header: {
    backgroundColor: COLORS.primary,
    padding: 20,
    paddingTop: 60,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTitle: { fontSize: 24, fontWeight: "900", color: COLORS.text },

  balanceCard: {
    backgroundColor: COLORS.background,
    margin: 20,
    padding: 25,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  balanceLabel: { fontSize: 16, color: "#888", marginBottom: 10 },
  coinRow: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
  balanceAmount: { fontSize: 36, fontWeight: "900", color: COLORS.text },
  historyLink: {
    color: COLORS.primary,
    textDecorationLine: "underline",
    fontWeight: "bold",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginLeft: 20,
    marginTop: 10,
  },

  rewardCard: {
    backgroundColor: COLORS.background,
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  rewardIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFFEE0",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  rewardName: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 3,
  },
  rewardCost: { fontSize: 14, color: COLORS.primary, fontWeight: "bold" },
  redeemBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  redeemBtnDisabled: { backgroundColor: "#ddd" },
  redeemBtnText: { color: COLORS.text, fontWeight: "bold" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: COLORS.background,
    height: "70%",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 15,
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: COLORS.text },
  emptyHistory: { alignItems: "center", marginTop: 50 },
  historyItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: "#f1f1f1",
  },
  historyItemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 4,
  },
  historyItemDate: { fontSize: 12, color: "#888" },
  historyItemCost: { fontSize: 16, fontWeight: "900", color: "#C83222" }, 
});
