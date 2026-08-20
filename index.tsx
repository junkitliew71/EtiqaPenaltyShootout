import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Etiqa theme
const COLORS = {
  primary: "#EFBF43",
  success: "#69C251",
  background: "#FFFFFF",
  text: "#000000",
  border: "#E0E0E0",
};

export default function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const enforceFreshLogin = async () => {
      await AsyncStorage.removeItem("currentUser");
    };
    enforceFreshLogin();
  }, []);

  const handleAuth = async () => {
    if (!username || !password) return alert("Fill in all fields.");
    setIsLoading(true);

    const googleAppScriptURL =
      "https://script.google.com/macros/s/AKfycbzjp5M4dsNu68eyL68vyW-Qf_JzbPDXK4cP2bKQeVvWT6U7CzPqeSflgCvU5Ga6RB5x/exec"; // <--- PASTE NEW URL HERE
      // replace this url for logs
    try {
      const response = await fetch(googleAppScriptURL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isLoginMode ? "login" : "register",
          username: username,
          password: password,
        }),
      });

      const result = await response.json();

      if (result.status === "error") {
        alert(result.message); //this displays "Incorrect password" or "User not found"
        setIsLoading(false);
        return;
      }

      if (result.status === "success") {
        if (isLoginMode) {
          // Sync cloud login with local app storage
          const existingProfile = await AsyncStorage.getItem(
            `userProfile_${username}`,
          );
          if (!existingProfile) {
            await AsyncStorage.setItem(
              `userProfile_${username}`,
              JSON.stringify({ totalPoints: 0, history: [] }),
            );
          }
          await AsyncStorage.setItem("currentUser", username);
          router.replace("/home");
        } else {
          alert("Account created! Please Login.");
          setIsLoginMode(true);
          setPassword("");
        }
      }
    } catch (e) {
      alert("Network Error. Could not connect to the database.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.logoCircle}>
          <Ionicons name="shield-checkmark" size={60} color={COLORS.primary} />
        </View>
        <Text style={styles.brandTitle}>Etiqa</Text>
        <Text style={styles.subTitle}>
          {isLoginMode ? "Welcome back!" : "Create your account"}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleAuth}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.buttonText}>
              {isLoginMode ? "Login" : "Register"}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={{ marginTop: 20 }}
          onPress={() => setIsLoginMode(!isLoginMode)}
        >
          <Text style={styles.linkText}>
            {isLoginMode
              ? "Don't have an account? Register"
              : "Already have an account? Login"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFFEE0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 5,
  },
  subTitle: { fontSize: 16, color: "#888", marginBottom: 30 },
  input: {
    width: "100%",
    backgroundColor: "#f1f1f1",
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  button: {
    width: "100%",
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: { color: COLORS.text, fontSize: 18, fontWeight: "bold" },
  linkText: { color: "#333", textDecorationLine: "underline" },
});
