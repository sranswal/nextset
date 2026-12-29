import { useEffect, useRef } from 'react'
import { Animated, Modal, Pressable, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { create } from 'zustand'
import { colors as c } from '@/theme/colors'

export type DialogButton = {
  text: string
  style?: 'default' | 'cancel' | 'destructive'
  onPress?: () => void | Promise<void>
}

type DialogState = {
  visible: boolean
  title: string
  message?: string
  buttons: DialogButton[]
  show: (title: string, message?: string, buttons?: DialogButton[]) => void
  hide: () => void
}

const useDialogStore = create<DialogState>((set) => ({
  visible: false,
  title: '',
  message: undefined,
  buttons: [{ text: 'OK' }],
  show: (title, message, buttons) =>
    set({
      visible: true,
      title,
      message,
      buttons: buttons?.length ? buttons : [{ text: 'OK' }],
    }),
  hide: () => set({ visible: false }),
}))

export function showAlert(
  title: string,
  message?: string,
  buttons?: DialogButton[],
) {
  useDialogStore.getState().show(title, message, buttons)
}

export function AppDialogHost() {
  const { visible, title, message, buttons, hide } = useDialogStore()
  const scale = useRef(new Animated.Value(0.94)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!visible) return
    scale.setValue(0.94)
    opacity.setValue(0)
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 22,
        stiffness: 320,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start()
  }, [visible, opacity, scale])

  const hasDestructive = buttons.some((b) => b.style === 'destructive')

  function closeWith(btn?: DialogButton) {
    hide()
    if (btn?.onPress) {
      setTimeout(() => {
        void btn.onPress?.()
      }, 10)
    }
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => closeWith(buttons.find((b) => b.style === 'cancel'))}
    >
      <Pressable
        onPress={() => closeWith(buttons.find((b) => b.style === 'cancel'))}
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.72)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}
      >
        <Animated.View
          style={{
            width: '100%',
            maxWidth: 360,
            backgroundColor: c.surface,
            borderColor: c.border,
            borderWidth: 1,
            borderRadius: 24,
            padding: 22,
            gap: 14,
            opacity,
            transform: [{ scale }],
          }}
        >
          <Pressable onPress={(e) => e.stopPropagation()} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: hasDestructive
                    ? 'rgba(255,148,123,0.14)'
                    : 'rgba(219,253,89,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={hasDestructive ? 'alert-circle' : 'information-circle'}
                  size={20}
                  color={hasDestructive ? c.danger : c.primary}
                />
              </View>
              <Text
                style={{
                  flex: 1,
                  fontFamily: 'Bold',
                  fontSize: 18,
                  lineHeight: 22,
                  color: c.text,
                  letterSpacing: -0.3,
                }}
              >
                {title}
              </Text>
            </View>
            {!!message && (
              <Text
                style={{
                  fontFamily: 'Body',
                  fontSize: 14,
                  lineHeight: 21,
                  color: c.textMuted,
                }}
              >
                {message}
              </Text>
            )}
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 6,
                flexWrap: 'wrap',
              }}
            >
              {buttons.map((b, i) => {
                const isCancel = b.style === 'cancel'
                const isDestructive = b.style === 'destructive'
                const isPrimary = !isCancel && !isDestructive
                return (
                  <Pressable
                    key={`${b.text}-${i}`}
                    onPress={() => closeWith(b)}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      paddingHorizontal: 18,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDestructive
                        ? c.danger
                        : isPrimary
                          ? c.primary
                          : c.surface2,
                      borderWidth: isCancel ? 1 : 0,
                      borderColor: c.border,
                      opacity: pressed ? 0.8 : 1,
                    })}
                  >
                    <Text
                      style={{
                        fontFamily: 'Bold',
                        fontSize: 14,
                        color: isCancel ? c.text : c.background,
                      }}
                    >
                      {b.text}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}
