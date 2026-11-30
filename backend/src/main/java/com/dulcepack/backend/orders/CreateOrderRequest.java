package com.dulcepack.backend.orders;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateOrderRequest(
    @NotBlank @Size(max = 140) String customerName,
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Size(max = 300) String deliveryAddress
) {
}
