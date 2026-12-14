---
tags: [sensores, automatización]
---
# Sensor inductivo

Detecta piezas metálicas sin contacto, a pocos milímetros.

## Cableado de 3 hilos
Marrón: positivo. Azul: negativo. Negro: señal. Puede ser PNP (entrega positivo al detectar) o NPN (entrega negativo): tiene que coincidir con la tarjeta de [[Entradas y salidas del PLC]].

## Comprobar si funciona
1. Acercar una pieza metálica: el LED del sensor debe encenderse.
2. Si el LED se enciende pero el PLC no lo ve, el problema está en el cableado o en la entrada: ver [[Entradas y salidas del PLC]].
3. Si el LED no se enciende, comprobar alimentación, distancia y que nada metálico lo tape.
