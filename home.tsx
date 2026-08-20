import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const COLORS = { primary: "#EFBF43", background: "#FFFFFF", text: "#000000" };

export default function FakeEtiqaHome() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState("");

  useEffect(() => {
    const loadUser = async () => {
      const user = await AsyncStorage.getItem("currentUser");
      setCurrentUser(user || "Guest");
    };
    loadUser();
  }, []);

  const handleLogout = async () => {
    await AsyncStorage.removeItem("currentUser");
    router.replace("/");
  };

  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/images/fakemainpage.jpeg")}
        style={styles.backgroundImage}
        resizeMode="stretch"
      />

      <View style={styles.header}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.gameButton}
        onPress={() => router.push("/game")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  header: { position: "absolute", top: 50, right: 20, zIndex: 10 },
  logoutButton: {
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  logoutText: { color: COLORS.primary, fontWeight: "bold" },
  gameButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "transparent",
  },
});
