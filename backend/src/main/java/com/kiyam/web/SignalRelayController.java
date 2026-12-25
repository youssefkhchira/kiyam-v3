package com.kiyam.web;

import tools.jackson.databind.ObjectMapper;
import com.kiyam.model.*;
import com.kiyam.repo.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/signal")
public class SignalRelayController {
  private final SignalDeviceRepository devices;
  private final SignalPreKeyRepository prekeys;
  private final SignalEnvelopeRepository envelopes;
  private final SignalDeviceTransferRepository transfers;
  private final UserRepository users;
  private final ObjectMapper json;

  public SignalRelayController(SignalDeviceRepository devices, SignalPreKeyRepository prekeys,
      SignalEnvelopeRepository envelopes, SignalDeviceTransferRepository transfers, UserRepository users, ObjectMapper json) {
    this.devices=devices; this.prekeys=prekeys; this.envelopes=envelopes; this.transfers=transfers; this.users=users; this.json=json;
  }
  private Long me(Authentication a) { return Auth.me(a); }
  private SignalDevice own(Long uid,Integer did) {
    return devices.findByUserIdAndDeviceId(uid,did).filter(d->d.enabled)
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Device not found"));
  }
  private boolean hasBase64Length(String value,int expectedBytes) {
    try { return Base64.getDecoder().decode(value).length==expectedBytes; }
    catch(IllegalArgumentException e) { return false; }
  }
  private String hashDeviceToken(String token) {
    if(!hasBase64Length(token,32))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Invalid device credential");
    try {
      byte[] digest=MessageDigest.getInstance("SHA-256").digest(Base64.getDecoder().decode(token));
      return HexFormat.of().formatHex(digest);
    } catch(Exception e) {
      throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Could not validate device credential");
    }
  }
  private void requireDevice(Long uid,Integer deviceId,Integer headerDeviceId,String token) {
    if(headerDeviceId==null || !deviceId.equals(headerDeviceId))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Device identity header does not match the request");
    SignalDevice device=own(uid,deviceId);
    String supplied=hashDeviceToken(token);
    if(device.authTokenHash==null || !MessageDigest.isEqual(
        device.authTokenHash.getBytes(StandardCharsets.UTF_8),supplied.getBytes(StandardCharsets.UTF_8)))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Invalid device credential");
  }
  private Object canonicalize(Object value) {
    if(value instanceof Map<?,?> map) {
      Map<String,Object> sorted=new TreeMap<>();
      map.forEach((key,item)->sorted.put(String.valueOf(key),canonicalize(item)));
      return sorted;
    }
    if(value instanceof List<?> list) return list.stream().map(this::canonicalize).toList();
    return value;
  }
  private void requireUser(Long uid) {
    if(!users.existsById(uid)) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"User not found");
  }

  public record DeviceDto(Integer deviceId,Integer registrationId,String deviceType,String encryptedDeviceName,
      boolean registered,boolean linked,boolean enabled,Long lastSeenAt) {}

  @GetMapping("/devices/{userId}")
  public List<DeviceDto> listDevices(Authentication a,@PathVariable Long userId) {
    requireUser(userId);
    return devices.findByUserIdAndEnabledTrue(userId).stream().map(d->new DeviceDto(d.deviceId,d.registrationId,d.deviceType,d.encryptedDeviceName,d.registered,d.deviceId>1,d.enabled,d.lastSeenAt==null?null:d.lastSeenAt.toEpochMilli())).toList();
  }

  @DeleteMapping("/devices/{deviceId}")
  @Transactional
  public void removeDevice(Authentication a,@PathVariable Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer requesterDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String requesterToken) {
    Long uid=me(a);
    if(deviceId==1) throw new ResponseStatusException(HttpStatus.CONFLICT,"The primary device cannot be removed");
    if(requesterDeviceId!=1 && !requesterDeviceId.equals(deviceId))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Only the primary device or this device can unlink it");
    requireDevice(uid,requesterDeviceId,requesterDeviceId,requesterToken);
    SignalDevice d=own(uid,deviceId);
    d.enabled=false;d.registered=false;d.identityJson=null;d.authTokenHash=null;
    devices.save(d);prekeys.deleteByUserIdAndDeviceId(uid,deviceId);envelopes.deleteMailbox(uid,deviceId);
  }

  public record RegisterDeviceReq(@NotNull Integer deviceId,@NotBlank String deviceType,String encryptedDeviceName) {}

  /**
   * Register the first device before the SDK publishes its identity and prekeys.
   * Secondary devices are provisioned only by the trusted-device transfer flow.
   */
  @PostMapping("/devices")
  @Transactional
  public Map<String,Integer> registerDevice(Authentication a,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken,
      @Valid @RequestBody RegisterDeviceReq r) {
    Long uid=me(a);
    if(r.deviceId()<1 || r.deviceId()>5
        || !Set.of("mobile","desktop","tablet","web").contains(r.deviceType()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid device registration");
    if(r.encryptedDeviceName()!=null) {
      if(r.encryptedDeviceName().length()>2048)
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Device name is too large");
      try { Base64.getDecoder().decode(r.encryptedDeviceName()); }
      catch(IllegalArgumentException e) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid encrypted device name");
      }
    }
    if(!Objects.equals(headerDeviceId,r.deviceId()))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Device identity header does not match registration");
    SignalDevice device=devices.findByUserIdAndDeviceId(uid,r.deviceId()).orElse(null);
    if(device==null) {
      if(r.deviceId()!=1 || devices.countByUserIdAndEnabledTrue(uid)>0)
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Secondary devices must be linked from a trusted device");
      device=new SignalDevice();
      device.userId=uid;
      device.deviceId=1;
      device.registrationId=1; // Replaced by publishIdentity with the SDK registration ID.
      device.deviceType=r.deviceType();
      device.authTokenHash=hashDeviceToken(deviceToken);
      device.enabled=true;
      device.linked=false;
    } else if(!device.enabled && r.deviceId()==1
        && devices.countByUserIdAndEnabledTrue(uid)==0) {
      // The authenticated account owner may recover the primary device when no
      // trusted device remains. Never reactivate a revoked secondary device.
      // Discard stale mailbox/prekeys and require this installation to publish
      // a fresh Signal identity and fresh prekeys.
      prekeys.deleteByUserIdAndDeviceId(uid,1);
      envelopes.deleteMailbox(uid,1);
      device.registrationId=1;
      device.identityJson=null;
      device.authTokenHash=hashDeviceToken(deviceToken);
      device.deviceType=r.deviceType();
      device.enabled=true;
      device.registered=false;
      device.linked=false;
      device.lastSeenAt=Instant.now();
    } else {
      requireDevice(uid,r.deviceId(),headerDeviceId,deviceToken);
      if(!device.enabled)
        throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Device not found");
    }
    if(r.encryptedDeviceName()!=null) device.encryptedDeviceName=r.encryptedDeviceName();
    device.lastSeenAt=Instant.now();
    devices.save(device);
    return Map.of("deviceId",device.deviceId);
  }

  public record IdentityReq(@NotNull Map<String,Object> identity,@NotNull Integer registrationId) {}
  @PutMapping("/identity")
  @Transactional
  public void publishIdentity(Authentication a,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken,@Valid @RequestBody IdentityReq r) {
    Long uid=me(a);
    SignalDevice device=devices.findByUserIdAndDeviceId(uid,deviceId).orElse(null);
    if(device==null) {
      if(deviceId!=1 || headerDeviceId!=1 || devices.countByUserIdAndEnabledTrue(uid)>0)
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Device must be linked from a trusted device");
      device=new SignalDevice(); device.userId=uid; device.deviceId=1; device.registrationId=r.registrationId();
      device.deviceType="mobile"; device.lastSeenAt=Instant.now();device.authTokenHash=hashDeviceToken(deviceToken);
    } else {
      requireDevice(uid,deviceId,headerDeviceId,deviceToken);
      if(!device.enabled) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Device not found");
    }
    try {
      if(r.registrationId()<1 || r.registrationId()>16383) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid registration ID");
      String encoded=json.writeValueAsString(canonicalize(r.identity()));
      // All devices on one account must use the exact same account identity.
      // A linked device cannot silently replace or fork the account identity.
      boolean mismatch=devices.findByUserIdAndEnabledTrue(uid).stream()
        .filter(other->other.identityJson!=null)
        .anyMatch(other->!other.identityJson.equals(encoded));
      if(mismatch) throw new ResponseStatusException(HttpStatus.CONFLICT,
        "This device identity does not match the account identity. Link the device from an already trusted device.");
      device.identityJson=encoded;
      device.registrationId=r.registrationId();
      device.registered=true;
      device.lastSeenAt=Instant.now();
      devices.save(device);
    } catch(ResponseStatusException e) { throw e; }
      catch(Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid identity"); }
  }

  @GetMapping("/identity/{userId}")
  public Map<String,Object> identity(Authentication a,@PathVariable Long userId) {
    requireUser(userId);
    return devices.findByUserIdAndEnabledTrue(userId).stream()
      .filter(d->d.identityJson!=null)
      .findFirst()
      .map(d->{try{return (Map<String,Object>) json.readValue(d.identityJson,Map.class);}
        catch(Exception e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Stored identity is invalid");}})
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Identity not published"));
  }

  public record PreKeyUploadReq(@NotEmpty List<@Valid PreKey> keys) {}
  public record PreKey(@NotBlank String type,@NotNull Integer keyId,@NotBlank String publicKey,String signature) {}
  @PostMapping("/prekeys")
  @Transactional
  public void uploadPreKeys(Authentication a,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken,@Valid @RequestBody PreKeyUploadReq r) {
    Long uid=me(a); requireDevice(uid,deviceId,headerDeviceId,deviceToken);
    if(r.keys().size()>202) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Too many prekeys in one upload");
    for(PreKey k:r.keys()) {
      if(!Set.of("ecPreKey","ecSignedPreKey","kemOneTimePreKey","kemLastResortPreKey").contains(k.type())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown prekey type");
      if(k.publicKey().length()>12000 || k.signature()!=null && k.signature().length()>2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Prekey too large");
      Optional<SignalPreKey> existing=prekeys.findByUserIdAndDeviceIdAndKeyTypeAndKeyId(uid,deviceId,k.type(),k.keyId());
      if(existing.isPresent()) {
        SignalPreKey current=existing.get();
        if(!current.publicKey.equals(k.publicKey()) || !Objects.equals(current.signature,k.signature()))
          throw new ResponseStatusException(HttpStatus.CONFLICT,"A different public key already uses this prekey ID");
        // Idempotent retries must never resurrect a one-time prekey already consumed.
        prekeys.save(current);
      } else {
        SignalPreKey p=new SignalPreKey(); p.userId=uid;p.deviceId=deviceId;p.keyType=k.type();p.keyId=k.keyId();p.publicKey=k.publicKey();p.signature=k.signature();prekeys.save(p);
      }
    }
    SignalDevice d=own(uid,deviceId); d.registered=true; d.lastSeenAt=Instant.now(); devices.save(d);
  }

  @GetMapping("/prekeys/{userId}/{deviceId}")
  @Transactional
  public Map<String,Object> fetchBundle(Authentication a,@PathVariable Long userId,@PathVariable Integer deviceId) {
    requireUser(userId); SignalDevice d=own(userId,deviceId);
    if(d.identityJson==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Device identity not published");
    SignalPreKey signed=prekeys.findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdDesc(userId,deviceId,"ecSignedPreKey").orElse(null);
    SignalPreKey last=prekeys.findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdDesc(userId,deviceId,"kemLastResortPreKey").orElse(null);
    if(signed==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"Device has not published its signed prekey");
    SignalPreKey ec=prekeys.lockAvailable(userId,deviceId,"ecPreKey").stream().findFirst().orElse(null);
    SignalPreKey kem=prekeys.lockAvailable(userId,deviceId,"kemOneTimePreKey").stream().findFirst().orElse(null);
    if(last==null && kem==null)
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Device has not published KEM prekeys");
    if(ec!=null) ec.consumed=true;
    if(kem!=null) kem.consumed=true;
    Map<String,Object> result=new LinkedHashMap<>();
    try { result.put("identity",json.readValue(d.identityJson,Map.class)); } catch(Exception e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR);}
    result.put("deviceId",deviceId);result.put("registrationId",d.registrationId);
    result.put("ecSignedPreKey",key(signed));
    result.put("ecOneTimePreKey",ec==null?null:key(ec));
    result.put("kemLastResortPreKey",last==null?null:key(last));
    result.put("kemOneTimePreKey",kem==null?null:key(kem));
    return result;
  }
  private Map<String,Object> key(SignalPreKey p) { Map<String,Object> m=new LinkedHashMap<>();m.put("keyId",p.keyId);m.put("publicKey",p.publicKey);if(p.signature!=null)m.put("signature",p.signature);return m; }

  @GetMapping("/prekeys/{userId}/{deviceId}/count")
  public Map<String,Long> counts(Authentication a,@PathVariable Long userId,@PathVariable Integer deviceId) {
    requireUser(userId);
    return Map.of("ec",prekeys.countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(userId,deviceId,"ecPreKey"),
      "kem",prekeys.countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(userId,deviceId,"kemOneTimePreKey"));
  }

  @GetMapping("/prekeys/{userId}/{deviceId}/inventory")
  public Map<String,Object> inventory(Authentication a,@PathVariable Long userId,@PathVariable Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken) {
    requireUser(userId);
    requireDevice(userId,deviceId,headerDeviceId,deviceToken);
    SignalPreKey signed=prekeys.findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdDesc(userId,deviceId,"ecSignedPreKey").orElse(null);
    SignalPreKey kem=prekeys.findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdDesc(userId,deviceId,"kemLastResortPreKey").orElse(null);
    Map<String,Object> result=new LinkedHashMap<>();
    result.put("ecSignedPreKey",metadata(signed));
    result.put("kemLastResortPreKey",metadata(kem));
    result.put("ecOneTimePreKeyCount",prekeys.countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(userId,deviceId,"ecPreKey"));
    result.put("kemOneTimePreKeyCount",prekeys.countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(userId,deviceId,"kemOneTimePreKey"));
    return result;
  }
  private Map<String,Object> metadata(SignalPreKey p) {
    if(p==null) return null;
    Map<String,Object> m=new LinkedHashMap<>();
    long created=p.createdAt.toEpochMilli();
    m.put("keyId",p.keyId);m.put("createdAt",created);m.put("expiresAt",created+14L*24*60*60*1000);m.put("publicKey",p.publicKey);
    return m;
  }

  @DeleteMapping("/prekeys/stale-kem")
  @Transactional
  public Map<String,Integer> clearStaleKemPreKeys(Authentication a,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken) {
    Long uid=me(a); requireDevice(uid,deviceId,headerDeviceId,deviceToken);
    long before=prekeys.countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(uid,deviceId,"kemOneTimePreKey");
    prekeys.deleteByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(uid,deviceId,"kemOneTimePreKey");
    return Map.of("cleared",Math.toIntExact(before));
  }

  public record SendEnvelopeReq(@NotNull Long targetUserId,@NotNull Integer targetDeviceId,@NotNull Integer senderDeviceId,
    @NotBlank String messageType,@NotBlank String deliveryClass,@NotNull Long timestamp,@NotBlank String clientMessageId,
    String contentKind,Long operationEpochMilliseconds,List<Integer> declaredDeviceIds,Integer recipientRegistrationId,
    String contentHint,@NotBlank String ciphertext) {}
  public record EnvelopeDto(String id,Long targetUserId,Integer targetDeviceId,Long senderUserId,Integer senderDeviceId,
    String messageType,String deliveryClass,Long timestamp,String clientMessageId,String contentKind,
    Long operationEpochMilliseconds,List<Integer> declaredDeviceIds,Integer recipientRegistrationId,String contentHint,
    String ciphertext,Long serverTimestamp) {}
  @PostMapping("/envelopes")
  @Transactional
  public Map<String,Object> send(Authentication a,@RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken,@Valid @RequestBody SendEnvelopeReq r) {
    Long uid=me(a); requireDevice(uid,r.senderDeviceId(),headerDeviceId,deviceToken);
    SignalDevice sender=own(uid,r.senderDeviceId());
    if(!sender.registered) throw new ResponseStatusException(HttpStatus.CONFLICT,"Sender device is not registered");
    SignalDevice target=own(r.targetUserId(),r.targetDeviceId());
    if(!target.registered) throw new ResponseStatusException(HttpStatus.CONFLICT,"Recipient device is not registered");
    if(r.clientMessageId().length()>128 || r.timestamp()<0
        || r.contentKind()!=null && r.contentKind().length()>24
        || r.contentHint()!=null && r.contentHint().length()>24
        || r.declaredDeviceIds()!=null && (r.declaredDeviceIds().isEmpty() || r.declaredDeviceIds().size()>5
          || new HashSet<>(r.declaredDeviceIds()).size()!=r.declaredDeviceIds().size()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid envelope metadata");
    if(r.recipientRegistrationId()!=null && !r.recipientRegistrationId().equals(target.registrationId))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Recipient device registration has changed");
    String declaredDeviceSet=r.declaredDeviceIds()==null?null:r.declaredDeviceIds().stream().sorted()
      .map(String::valueOf).collect(java.util.stream.Collectors.joining(","));
    boolean deviceSetChecked=false;
    if(r.declaredDeviceIds()!=null) {
      List<Integer> actualDeviceIds=devices.findByUserIdAndEnabledTrue(r.targetUserId()).stream()
        .filter(d->d.registered).map(d->d.deviceId).sorted().toList();
      List<Integer> declaredDeviceIds=r.declaredDeviceIds().stream().sorted().toList();
      if(!actualDeviceIds.equals(declaredDeviceIds))
        throw new ResponseStatusException(HttpStatus.CONFLICT,"Recipient device set changed; refresh devices and retry");
      deviceSetChecked=true;
    }
    boolean needsSync=!r.targetUserId().equals(uid) && devices.findByUserIdAndEnabledTrue(uid).stream()
      .filter(d->d.registered).count()>1;
    if(!Set.of("ciphertext","prekey_bundle","sender_key","unidentified_sender","retry_request").contains(r.messageType())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid envelope type");
    if(!Set.of("user-visible","background-sync","ephemeral").contains(r.deliveryClass())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid delivery class");
    if(r.ciphertext().length()>1000000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Envelope too large");
    SignalEnvelope e=envelopes.findBySenderUserIdAndClientMessageIdAndTargetUserIdAndTargetDeviceId(uid,r.clientMessageId(),r.targetUserId(),r.targetDeviceId()).orElseGet(SignalEnvelope::new);
    if(e.id==null) e.id=UUID.randomUUID();
    if(e.senderUserId!=null) {
      boolean same=e.targetUserId.equals(r.targetUserId()) && e.targetDeviceId.equals(r.targetDeviceId())
        && e.senderDeviceId.equals(r.senderDeviceId()) && e.messageType.equals(r.messageType())
        && e.deliveryClass.equals(r.deliveryClass()) && e.ciphertext.equals(r.ciphertext())
        && Objects.equals(e.declaredDeviceIds,declaredDeviceSet)
        && Objects.equals(e.recipientRegistrationId,r.recipientRegistrationId());
      if(!same) throw new ResponseStatusException(HttpStatus.CONFLICT,"Client message ID was already used for a different envelope");
      Map<String,Object> duplicate=new LinkedHashMap<>();
      duplicate.put("messageId",e.id.toString());duplicate.put("serverTimestamp",e.createdAt.toEpochMilli());
      duplicate.put("duplicate",true);
      if(deviceSetChecked) duplicate.put("deviceSetChecked",true);
      if(needsSync) duplicate.put("needsSync",true);
      return duplicate;
    }
    e.targetUserId=r.targetUserId();e.targetDeviceId=r.targetDeviceId();e.senderUserId=uid;e.senderDeviceId=r.senderDeviceId();
    e.messageType=r.messageType();e.deliveryClass=r.deliveryClass();e.timestamp=r.timestamp();e.clientMessageId=r.clientMessageId();
    e.contentKind=r.contentKind();e.operationEpochMilliseconds=r.operationEpochMilliseconds();
    e.declaredDeviceIds=declaredDeviceSet;
    e.recipientRegistrationId=r.recipientRegistrationId();e.contentHint=r.contentHint();e.ciphertext=r.ciphertext();e.createdAt=Instant.now();envelopes.save(e);
    Map<String,Object> accepted=new LinkedHashMap<>();
    accepted.put("messageId",e.id.toString());accepted.put("serverTimestamp",e.createdAt.toEpochMilli());
    accepted.put("duplicate",false);
    if(deviceSetChecked) accepted.put("deviceSetChecked",true);
    if(needsSync) accepted.put("needsSync",true);
    return accepted;
  }

  @GetMapping("/envelopes")
  @Transactional
  public List<EnvelopeDto> poll(Authentication a,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken) {
    Long uid=me(a);
    requireDevice(uid,deviceId,headerDeviceId,deviceToken);
    SignalDevice device=own(uid,deviceId);
    device.lastSeenAt=Instant.now();
    devices.save(device);
    return envelopes.findTop100ByTargetUserIdAndTargetDeviceIdAndDeliveredFalseOrderByCreatedAtAsc(uid,deviceId).stream()
      .map(e->new EnvelopeDto(e.id.toString(),e.targetUserId,e.targetDeviceId,e.senderUserId,e.senderDeviceId,e.messageType,e.deliveryClass,
        e.timestamp,e.clientMessageId,e.contentKind,e.operationEpochMilliseconds,
        e.declaredDeviceIds==null||e.declaredDeviceIds.isBlank()?null:Arrays.stream(e.declaredDeviceIds.split(",")).map(Integer::valueOf).toList(),
        e.recipientRegistrationId,e.contentHint,e.ciphertext,e.createdAt.toEpochMilli())).toList();
  }

  @PostMapping("/envelopes/{id}/ack")
  @Transactional
  public void ack(Authentication a,@PathVariable UUID id,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken) {
    Long uid=me(a);requireDevice(uid,deviceId,headerDeviceId,deviceToken);
    SignalEnvelope e=envelopes.findById(id).orElse(null);
    if(e==null) return;
    if(!e.targetUserId.equals(uid)||!e.targetDeviceId.equals(deviceId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    envelopes.delete(e);
  }

  public record CreateDeviceTransferReq(@NotNull UUID transferId,@NotNull Integer registrationId,
      @NotBlank String deviceType,@NotBlank String receiverPublicKey,@NotBlank String deviceAuthToken) {}
  public record ApproveDeviceTransferReq(@NotNull Integer registrationId,@NotBlank String deviceType,
      @NotBlank String receiverPublicKey,@NotBlank String senderPublicKey,
      @NotBlank String ciphertext,@NotBlank String iv,@NotBlank String authTag,
      @NotNull Integer backupVersion,@NotNull Long backupTimestamp,@NotNull Integer backupSizeBytes) {}
  public record DeviceTransferDto(String id,String status,Integer deviceId,String senderPublicKey,String ciphertext,
      String iv,String authTag,Integer backupVersion,Long backupTimestamp,Integer backupSizeBytes,Long expiresAt) {}

  @PostMapping("/device-transfers")
  @Transactional
  public DeviceTransferDto createDeviceTransfer(Authentication a,@Valid @RequestBody CreateDeviceTransferReq r) {
    Long uid=me(a);
    requireUser(uid);
    if(r.registrationId()<1 || r.registrationId()>16383)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid registration ID");
    if(!Set.of("mobile","desktop","tablet","web").contains(r.deviceType()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid device type");
    if(!hasBase64Length(r.receiverPublicKey(),32))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid transfer public key");
    String authHash=hashDeviceToken(r.deviceAuthToken());
    if(devices.findByUserIdAndEnabledTrue(uid).stream().noneMatch(d->d.registered))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"This account has no linked device available to approve the request");
    if(transfers.countByUserIdAndStatusAndExpiresAtAfter(uid,"PENDING",Instant.now())>=5)
      throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many pending device-link requests");

    List<SignalDeviceTransfer> expired=transfers.findByExpiresAtBefore(Instant.now());
    for(SignalDeviceTransfer stale:expired) {
      if(stale.deviceId!=null && !"COMPLETE".equals(stale.status)) {
        devices.findByUserIdAndDeviceId(stale.userId,stale.deviceId).ifPresent(d->{
          d.enabled=false;d.registered=false;d.identityJson=null;d.authTokenHash=null;devices.save(d);
        });
        prekeys.deleteByUserIdAndDeviceId(stale.userId,stale.deviceId);
        envelopes.deleteMailbox(stale.userId,stale.deviceId);
      }
    }
    transfers.deleteByExpiresAtBefore(Instant.now());
    if(transfers.existsById(r.transferId()))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Transfer ID already exists");

    SignalDeviceTransfer transfer=new SignalDeviceTransfer();
    transfer.id=r.transferId();transfer.userId=uid;transfer.deviceId=null;
    transfer.registrationId=r.registrationId();transfer.deviceType=r.deviceType();
    transfer.receiverPublicKey=r.receiverPublicKey();transfer.newDeviceAuthTokenHash=authHash;
    transfer.createdAt=Instant.now();transfer.expiresAt=transfer.createdAt.plusSeconds(300);
    transfers.save(transfer);
    return new DeviceTransferDto(transfer.id.toString(),transfer.status,null,null,null,null,null,null,null,null,
      transfer.expiresAt.toEpochMilli());
  }

  @PostMapping("/device-transfers/{transferId}/approve")
  @Transactional
  public DeviceTransferDto approveDeviceTransfer(Authentication a,@PathVariable UUID transferId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String primaryToken,@Valid @RequestBody ApproveDeviceTransferReq r) {
    Long uid=me(a);
    requireDevice(uid,headerDeviceId,headerDeviceId,primaryToken);
    SignalDevice approver=own(uid,headerDeviceId);
    if(!approver.registered) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Approving device is not initialized");
    SignalDeviceTransfer transfer=transfers.findById(transferId)
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Transfer expired or not found"));
    if(!transfer.userId.equals(uid) || !"PENDING".equals(transfer.status))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Transfer is not pending for this account");
    if(transfer.expiresAt.isBefore(Instant.now()))
      throw new ResponseStatusException(HttpStatus.GONE,"Transfer QR code expired");
    if(!transfer.registrationId.equals(r.registrationId()) || !transfer.deviceType.equals(r.deviceType())
        || !transfer.receiverPublicKey.equals(r.receiverPublicKey()) || !hasBase64Length(r.receiverPublicKey(),32)
        || !hasBase64Length(r.senderPublicKey(),32) || !hasBase64Length(r.iv(),12) || !hasBase64Length(r.authTag(),16)
        || r.ciphertext().length()>100000)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid encrypted transfer payload");
    if(r.backupVersion()!=2 || r.backupTimestamp()<0 || r.backupSizeBytes()<0 || r.backupSizeBytes()>50000)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid backup metadata");

    List<SignalDevice> active=devices.findByUserIdAndEnabledTrue(uid);
    if(active.size()>=5)
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Maximum of five linked devices reached");
    int next=java.util.stream.IntStream.rangeClosed(2,5)
      .filter(i->active.stream().noneMatch(d->d.deviceId==i)).findFirst()
      .orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT,"Maximum of five linked devices reached"));
    SignalDevice target=devices.findByUserIdAndDeviceId(uid,next).orElseGet(SignalDevice::new);
    target.userId=uid;target.deviceId=next;target.registrationId=transfer.registrationId;
    target.deviceType=transfer.deviceType;target.identityJson=null;target.registered=false;
    target.authTokenHash=transfer.newDeviceAuthTokenHash;target.linked=true;target.enabled=true;
    target.lastSeenAt=Instant.now();devices.save(target);

    transfer.deviceId=next;transfer.senderPublicKey=r.senderPublicKey();transfer.ciphertext=r.ciphertext();
    transfer.iv=r.iv();transfer.authTag=r.authTag();transfer.backupVersion=r.backupVersion();
    transfer.backupTimestamp=r.backupTimestamp();transfer.backupSizeBytes=r.backupSizeBytes();
    transfer.status="APPROVED";transfer.expiresAt=Instant.now().plusSeconds(600);transfers.save(transfer);
    return new DeviceTransferDto(transfer.id.toString(),transfer.status,transfer.deviceId,transfer.senderPublicKey,
      transfer.ciphertext,transfer.iv,transfer.authTag,transfer.backupVersion,transfer.backupTimestamp,
      transfer.backupSizeBytes,transfer.expiresAt.toEpochMilli());
  }

  @GetMapping("/device-transfers/{transferId}")
  @Transactional
  public DeviceTransferDto pollDeviceTransfer(Authentication a,@PathVariable UUID transferId,
      @RequestHeader("X-Kiyam-Device-Token") String newDeviceToken) {
    Long uid=me(a);
    SignalDeviceTransfer transfer=transfers.findById(transferId)
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Transfer expired or not found"));
    if(!transfer.userId.equals(uid) || !MessageDigest.isEqual(
        transfer.newDeviceAuthTokenHash.getBytes(StandardCharsets.UTF_8),
        hashDeviceToken(newDeviceToken).getBytes(StandardCharsets.UTF_8)))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    if(transfer.expiresAt.isBefore(Instant.now()))
      throw new ResponseStatusException(HttpStatus.GONE,"Transfer QR code expired");
    return new DeviceTransferDto(transfer.id.toString(),transfer.status,transfer.deviceId,transfer.senderPublicKey,
      transfer.ciphertext,transfer.iv,transfer.authTag,transfer.backupVersion,transfer.backupTimestamp,
      transfer.backupSizeBytes,transfer.expiresAt.toEpochMilli());
  }

  @PostMapping("/device-transfers/{transferId}/complete")
  @Transactional
  public void completeDeviceTransfer(Authentication a,@PathVariable UUID transferId,@RequestParam Integer deviceId,
      @RequestHeader("X-Kiyam-Device-Id") Integer headerDeviceId,
      @RequestHeader("X-Kiyam-Device-Token") String deviceToken) {
    Long uid=me(a);
    requireDevice(uid,deviceId,headerDeviceId,deviceToken);
    SignalDeviceTransfer transfer=transfers.findById(transferId)
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    if(!transfer.userId.equals(uid) || !Objects.equals(transfer.deviceId,deviceId))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    if("COMPLETE".equals(transfer.status)) return;
    if(!"APPROVED".equals(transfer.status))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Transfer has not been approved");
    transfer.status="COMPLETE";transfers.save(transfer);
  }

  @DeleteMapping("/device-transfers/{transferId}")
  @Transactional
  public void cancelDeviceTransfer(Authentication a,@PathVariable UUID transferId,
      @RequestHeader("X-Kiyam-Device-Token") String newDeviceToken) {
    Long uid=me(a);
    SignalDeviceTransfer transfer=transfers.findById(transferId)
      .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    if(!transfer.userId.equals(uid) || !MessageDigest.isEqual(
        transfer.newDeviceAuthTokenHash.getBytes(StandardCharsets.UTF_8),
        hashDeviceToken(newDeviceToken).getBytes(StandardCharsets.UTF_8)))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    if("COMPLETE".equals(transfer.status))
      throw new ResponseStatusException(HttpStatus.CONFLICT,"Completed transfer cannot be cancelled");
    if(transfer.deviceId!=null) {
      devices.findByUserIdAndDeviceId(uid,transfer.deviceId).ifPresent(d->{
        d.enabled=false;d.registered=false;d.identityJson=null;d.authTokenHash=null;devices.save(d);
      });
      prekeys.deleteByUserIdAndDeviceId(uid,transfer.deviceId);
      envelopes.deleteMailbox(uid,transfer.deviceId);
    }
    transfers.delete(transfer);
  }
}
