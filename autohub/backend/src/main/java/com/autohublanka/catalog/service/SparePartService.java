package com.autohublanka.catalog.service;

import com.autohublanka.catalog.dto.SparePartRequest;
import com.autohublanka.catalog.dto.SparePartResponse;
import com.autohublanka.catalog.entity.Category;
import com.autohublanka.catalog.entity.SparePart;
import com.autohublanka.catalog.repository.CategoryRepository;
import com.autohublanka.catalog.repository.FitmentRepository;
import com.autohublanka.catalog.repository.SparePartRepository;
import com.autohublanka.common.exception.ConflictException;
import com.autohublanka.common.exception.NotFoundException;
import com.autohublanka.common.util.Text;
import com.autohublanka.inventory.entity.Inventory;
import com.autohublanka.inventory.repository.InventoryRepository;
import com.autohublanka.inventory.repository.StockMovementRepository;
import com.autohublanka.marketing.entity.Discount;
import com.autohublanka.marketing.repository.DiscountRepository;
import com.autohublanka.marketing.repository.PromotionRepository;
import com.autohublanka.marketing.service.PricingService;
import com.autohublanka.procurement.repository.PurchaseOrderItemRepository;
import com.autohublanka.procurement.repository.PurchaseRequestRepository;
import com.autohublanka.sales.repository.CartItemRepository;
import com.autohublanka.sales.repository.OrderItemRepository;
import com.autohublanka.sales.repository.WishlistItemRepository;
import com.autohublanka.support.repository.ReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
public class SparePartService {

    private final SparePartRepository sparePartRepository;
    private final CategoryRepository categoryRepository;
    private final InventoryRepository inventoryRepository;
    private final StockMovementRepository movementRepository;
    private final PricingService pricingService;
    private final FitmentRepository fitmentRepository;
    private final DiscountRepository discountRepository;
    private final PromotionRepository promotionRepository;
    private final CartItemRepository cartItemRepository;
    private final WishlistItemRepository wishlistRepository;
    private final OrderItemRepository orderItemRepository;
    private final PurchaseRequestRepository purchaseRequestRepository;
    private final PurchaseOrderItemRepository purchaseOrderItemRepository;
    private final ReviewRepository reviewRepository;

    public SparePartService(SparePartRepository sparePartRepository,
                            CategoryRepository categoryRepository,
                            InventoryRepository inventoryRepository,
                            StockMovementRepository movementRepository,
                            PricingService pricingService,
                            FitmentRepository fitmentRepository,
                            DiscountRepository discountRepository,
                            PromotionRepository promotionRepository,
                            CartItemRepository cartItemRepository,
                            WishlistItemRepository wishlistRepository,
                            OrderItemRepository orderItemRepository,
                            PurchaseRequestRepository purchaseRequestRepository,
                            PurchaseOrderItemRepository purchaseOrderItemRepository,
                            ReviewRepository reviewRepository) {
        this.sparePartRepository = sparePartRepository;
        this.categoryRepository = categoryRepository;
        this.inventoryRepository = inventoryRepository;
        this.movementRepository = movementRepository;
        this.pricingService = pricingService;
        this.fitmentRepository = fitmentRepository;
        this.discountRepository = discountRepository;
        this.promotionRepository = promotionRepository;
        this.cartItemRepository = cartItemRepository;
        this.wishlistRepository = wishlistRepository;
        this.orderItemRepository = orderItemRepository;
        this.purchaseRequestRepository = purchaseRequestRepository;
        this.purchaseOrderItemRepository = purchaseOrderItemRepository;
        this.reviewRepository = reviewRepository;
    }

    @Transactional(readOnly = true)
    /** Catalogue search. {@code make} = parts that fit any model of that vehicle make (e.g. every Toyota). */
    public List<SparePartResponse> search(String search, Long categoryId, Long vehicleId, String make, boolean activeOnly) {
        List<SparePart> parts = sparePartRepository.search(Text.clean(search), categoryId, vehicleId, Text.clean(make), activeOnly);
        if (parts.isEmpty()) {
            return List.of();
        }

        Map<Long, Integer> stock = inventoryRepository
                .findBySparePartIdIn(parts.stream().map(SparePart::getId).toList())
                .stream()
                .collect(Collectors.toMap(i -> i.getSparePart().getId(), Inventory::getQuantity));
        Map<Long, Discount> discounts = pricingService.runningDiscounts();

        return parts.stream()
                .map(p -> SparePartResponse.from(p, stock.get(p.getId()), discounts.get(p.getId()), null))
                .toList();
    }

    @Transactional(readOnly = true)
    public SparePartResponse findById(Long id) {
        return toResponse(getPart(id));
    }

    public SparePartResponse create(SparePartRequest request) {
        String sku = request.sku().trim().toUpperCase();
        if (sparePartRepository.existsBySkuIgnoreCase(sku)) {
            throw new ConflictException("SKU " + sku + " is already used by another spare part");
        }

        SparePart part = new SparePart();
        apply(part, request, sku);
        sparePartRepository.save(part);
        // No stock record here: the inventory manager adds it on the Stock Levels page (InventoryService.create).
        // Until then the part shows "No record" and is out of stock in the shop.
        return toResponse(part);
    }

    public SparePartResponse update(Long id, SparePartRequest request) {
        SparePart part = getPart(id);
        String sku = request.sku().trim().toUpperCase();
        if (sparePartRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new ConflictException("SKU " + sku + " is already used by another spare part");
        }
        apply(part, request, sku);
        return toResponse(sparePartRepository.save(part));
    }

    /**
     * Physical delete.
     * Blocked while the part appears in sales or procurement history.
     * Owned data (stock record + movements, fitments, discounts, promotion links, cart and wishlist lines) is deleted with it.
     */
    public void delete(Long id) {
        SparePart part = getPart(id);

        List<String> usedBy = new ArrayList<>();
        addUsage(usedBy, orderItemRepository.countBySparePartId(id), "customer order line(s)");
        addUsage(usedBy, purchaseOrderItemRepository.countBySparePartId(id), "purchase order line(s)");
        addUsage(usedBy, purchaseRequestRepository.countBySparePartId(id), "purchase request(s)");
        if (!usedBy.isEmpty()) {
            throw new ConflictException("'" + part.getName() + "' cannot be deleted because it is used in "
                    + String.join(", ", usedBy) + ". Delete those records first, or mark the part inactive.");
        }

        cartItemRepository.deleteBySparePart(id);
        wishlistRepository.deleteBySparePart(id);
        fitmentRepository.deleteBySparePartId(id);
        discountRepository.deleteBySparePartId(id);
        promotionRepository.findBySparePart(id).forEach(promotion -> promotion.getSpareParts().remove(part));

        inventoryRepository.findBySparePartId(id).ifPresent(inventory -> {
            movementRepository.deleteAll(movementRepository.findByInventoryId(inventory.getId()));
            inventoryRepository.delete(inventory);
        });

        sparePartRepository.delete(part);
    }

    private static void addUsage(List<String> usedBy, long count, String label) {
        if (count > 0) {
            usedBy.add(count + " " + label);
        }
    }

    private void apply(SparePart part, SparePartRequest request, String sku) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> NotFoundException.of("Category", request.categoryId()));

        part.setName(request.name().trim());
        part.setSku(sku);
        part.setBrand(Text.clean(request.brand()));
        part.setDescription(Text.clean(request.description()));
        part.setPrice(request.price());
        part.setImageUrl(Text.clean(request.imageUrl()));
        part.setWarrantyMonths(request.warrantyMonths());
        part.setActive(request.active() == null || request.active());
        part.setCategory(category);
    }

    public SparePartResponse toResponse(SparePart part) {
        Integer stock = inventoryRepository.findBySparePartId(part.getId())
                .map(Inventory::getQuantity)
                .orElse(null);
        return SparePartResponse.from(part, stock,
                pricingService.runningDiscountFor(part.getId()),
                reviewRepository.averageRating(part.getId()));
    }

    SparePart getPart(Long id) {
        return sparePartRepository.findById(id).orElseThrow(() -> NotFoundException.of("Spare part", id));
    }
}
