# Glossary
 
Type Space
: either u8 or u16

Component
: a single scalar number in a vector ( aka element )

Vector
: a tuple of components

Dim
: the count of components in a vector; vec3 -> dim=3, vec2 -> dim=2

Packet
: a single vector of scalar values 

Width
: bytes per component ... u8 -> width=1 byte, u16 -> width=2 bytes

Stride
: bytes per vector ... a u16 v3 has stride = ( width * dim ) = 2 * 3 = 6

Max
: largest possible component value in the type space
