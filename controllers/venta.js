 'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    liquidarf: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const {idfactura, nwsaldoc, idcli, fcus_id} = params;

        mysqlConnection.query("Update fc_ventas Set fcvta_estado=5, fcvta_fecha_pago_credito=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), id_cajero="+fcus_id+" Where fcvta_id="+ idfactura, (err, rowsu)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar estado de factura al crédito!",
                    error: err
                });  
            }
            //--Actualizar nuevo saldo del cliente
            mysqlConnection.query("Update fc_clientes Set fccl_saldo_positivo="+nwsaldoc+", fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+ idcli, (err, rowsuc)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar saldo positivo de cliente!",
                        error: err
                    });  
                }
                let querycn = `
                        SELECT f.fcvta_subtotal sub, f.fcvta_isv isv, f.fcvta_total tot, IFNULL(f.fcvta_num_puntos,0) puntos, f.fcvta_efectivo_recibido efectivo, d.fcdv_id id, d.fcdv_cantidad cant, d.fcdv_precio_costo precioc, d.fcdv_precio_ventaf preciov, d.fcdv_importe importe, 
                        d.fcpr_id idp, d.fcal_id almz, p.fcpr_nombre producto, d.fcvta_id idv, d.fcal_id idalm, l.fccl_nombre_completo cliente, l.fccl_rtn rtn, l.fccl_direccion direc, (SELECT fcdf_cai From fc_datos_facturacion) cai, (SELECT concat(fcdf_rango_min,' al ',fcdf_rango_max)  
                        From fc_datos_facturacion) rango, (SELECT fcdf_fecha_limite From fc_datos_facturacion) flim, f.fcvta_numero fact, f.fcvta_descuento desct, f.fcus_id, f.id_cajero, f.fcvta_tipo tventa, u.fcus_nombre vendedor, (select fcus_nombre from fc_usuarios where fcus_id=f.id_cajero) cajero 
                        FROM fc_ventas f Inner Join fc_det_ventas d On f.fcvta_id=d.fcvta_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id 
                        Inner Join fc_clientes l on l.fccl_id=f.fccl_id Inner Join fc_usuarios u On u.fcus_id=f.fcus_id WHERE d.fcdv_entrega != 'De' and d.fcvta_id=`+idfactura+`;
                    `;
                mysqlConnection.query(querycn, (err, rowsdf)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al consultar detalle de factura cobrada!",
                            error: err
                        });  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se liquidó la factura correctamente!",
                        detalle: rowsdf
                    });
                });
            });
        });
    },
    //--Registrar una nueva venta--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
		const dataProducts = params.detVenta;

        //-- Crear objeto de venta
        const {fcvta_subtotal, fcvta_isv, fcvta_total, fcvta_descuento, fcvta_estado, fcvta_flete, fcvta_fecha_flete, fcvta_observacion, fccl_id, fcus_id, orgcotiza, fccv_id, fcvta_tipo, new_credito, fcvta_puntos} = params;

        const query = `
            INSERT INTO fc_ventas (fcvta_fecha, fcvta_subtotal, fcvta_isv, fcvta_total, fcvta_descuento, fcvta_estado, fcvta_tipo, fcvta_flete, fcvta_fecha_flete, fcvta_observacion, fcvta_puntos, fcvta_num_puntos, fcvta_fecha_mod, fccl_id, fcus_id, id_cajero) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 0);
        `;
        
        mysqlConnection.query(query, [fcvta_subtotal, fcvta_isv, fcvta_total, fcvta_descuento, fcvta_estado, fcvta_tipo, fcvta_flete, fcvta_fecha_flete, fcvta_observacion, fcvta_puntos, fccl_id, fcus_id], (err, rows)=>{
            if(err){
                //console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar venta!",
                    error: err
                });  
            }
            let idvta = rows.insertId;
            //--Registrar detalle de productos--//
            dataProducts.forEach((detPro) => {
                mysqlConnection.query("INSERT INTO fc_det_ventas (fcdv_cantidad, fcdv_precio_costo, fcdv_precio_venta, fcdv_precio_ventaf, fcdv_importe, fcdv_pcdescuento, fcdv_vdescuento, fcdv_entrega, fcdv_fecha_mod, fcpr_id, fcvta_id, fcal_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precioc, detPro.preoriginalvta, detPro.precio, detPro.importe, detPro.pcdescln, detPro.vdescln, detPro.entrega, detPro.id, idvta, detPro.idalm], (err, rowsd)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar detalle de factura de venta!",
                            error: err
                        }); 
                    }
                    //**Reducir stock disponible del producto en el almacen ingresado */    
                });
            });
            //--Validar si la venta se crea a partir de una cotización--
            if(orgcotiza == 'No'){
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la venta correctamente!"
                }); 
            }else{
                mysqlConnection.query("Update fc_cotiza_ventas Set fccv_estado='Cerrada', fccv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccv_id="+ fccv_id, (err, rowsupc)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar estado de cotización de venta!",
                            error: err
                        });  
                    }
                    return res.status(200).send({
                            status: "Success",
                            message: "Se registró la venta correctamente!"
                        });
                });
            }
        });
	},
    //**Actualizar saldo actual del cliente */

    //--Registrar factura venta--//
    savetk: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
		const dataProducts = params.detventa;
        //--fctk_num_puntos, detPro.puntos
        const queryd = "INSERT INTO fc_ticket_ventas (fctk_subtotal, fctk_isv, fctk_total, fctk_desc, fctk_cant, fctk_producto, fctk_precioc, fctk_preciov, fctk_importe, fctk_cliente, fctk_efectivo, fctk_copia, fctk_rtn, fctk_direccion, fctk_rango, fctk_flimite, vendedor, cajero, puntos, codigo, almacen, fcvta_id, fcpr_id, fcal_id, bodega) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);"
        //--Registrar detalle de productos--//
        dataProducts.forEach((detPro) => {
            mysqlConnection.query(queryd, [detPro.sub, detPro.isv, detPro.tot, detPro.desct, detPro.cant, detPro.producto, detPro.precioc, detPro.preciov, detPro.importe, detPro.cliente, detPro.efectivo, detPro.rtn, detPro.direc, detPro.rango, detPro.flim, detPro.vendedor, detPro.cajero, detPro.puntos, detPro.codigo, detPro.almacen, detPro.idv, detPro.idp, detPro.idalm, detPro.bodg], (err, rowsd)=>{
                if(err){
                    //console.log('error al registrar ticket: ' + err)
                    //console.log('query: ' + queryd)
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar ticket de factura de venta!",
                        error: err
                    }); 
                }  
            });
        });
        return res.status(200).send({
            status: "Success",
            message: "Se registró el ticket de venta correctamente!"
        });   
	},
    //--Registrar monto de caja inicial--//
    savecj: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Crear objeto de caja
        const {monto, fcus_id} = params;
        const query = `
            INSERT INTO fc_caja (fccj_fecha, fccj_monto, fccj_fecha_mod, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?);
        `;
        mysqlConnection.query(query, [monto, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar caja!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se registró el monto de caja correctamente!"
            });        
        });
	},
    //--Actualización de una venta en específico--//
    update: (req, res) => {
		//--Recoger datos del venta
		const params = req.body;
        const dataProducts = params.detVenta;

        //--Comprobar si venta existe en base de datos--//
        mysqlConnection.query("SELECT fcvta_tipo tipo FROM fc_ventas WHERE fcvta_id = "+params.fcvta_id+";", (err, vta)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar venta específica!"
                });  
            }
            if (vta.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de venta
                const {fcvta_subtotal, fcvta_isv, fcvta_total, fcvta_descuento, fcvta_estado, fcvta_flete, fcvta_fecha_flete, fcvta_observacion, fccl_id, fcus_id, fcvta_id, fcvta_tipo, new_credito, fcvta_puntos} = params;
                let query = ``;
                //console.log('estado: ' + fcvta_estado)
                if(fcvta_estado == 3){
                    //--Se cancela factura, unicamente se modifica el estado, fecha y usuario que modificó, luego se actualiza stock de productos
                    query = `
                        UPDATE fc_ventas SET fcvta_estado=`+fcvta_estado+`, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_usuario_mod=`+fcus_id+` WHERE fcvta_id=`+fcvta_id+`
                    `;
                    //--Actualizar información del venta--//
                    mysqlConnection.query(query, (err, rows)=>{
                        if(err){
                            //console.log('err al actualizar venta: ' + err)
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar factura de venta!",
                                error: err
                            }); 
                        }
                         return res.status(200).send({
                            status: "Success",
                            message: "Se registró la venta correctamente!"
                        });
                        /**let tiporig = vta[0].tipo;
                        // Validar si se paga al crédito o contado 
                        if(fcvta_tipo == 'Contado'){
                            if(tiporig == 'Crédito'){   
                                //--venta originalmente al crédito y se modifica a contado, se procede a actualizar saldo actual del cliente
                                mysqlConnection.query("Update fc_clientes Set fccl_credito_actual="+new_credito+", fcvta_flete="+fcvta_flete+" Where fccl_id="+ fccl_id, (err, rowscl)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al actualizar estado actual del cliente!",
                                            error: err
                                        });  
                                    }
                                    return res.status(200).send({
                                        status: "Success",
                                        message: "Se registró la venta correctamente!"
                                    });
                                });
                            }else{
                                //--venta al contado originalmente y despues de modificar
                                return res.status(200).send({
                                    status: "Success",
                                    message: "UPDATE 1 Se actualizó la venta correctamente!"
                                });
                            }
                        }else{
                            //--Crédito, actualizar saldo actual del cliente
                            mysqlConnection.query("Update fc_clientes Set fccl_credito_actual="+new_credito+", fcvta_flete="+fcvta_flete+" Where fccl_id="+ fccl_id, (err, rowscl)=>{
                                if(err){
                                    console.log(err)
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al actualizar estado actual del cliente!",
                                        error: err
                                    });  
                                }
                                return res.status(200).send({
                                    status: "Success",
                                    message: "UPDATE 2 Se actualizó la venta correctamente!"
                                });
                            });
                        } */
                    });
                }else{
                    query = `
                        UPDATE fc_ventas SET fcvta_subtotal=`+fcvta_subtotal+`, fcvta_isv=`+fcvta_isv+`, fcvta_total=`+fcvta_total+`, fcvta_descuento=`+fcvta_descuento+`, fcvta_estado=`+fcvta_estado+`, fcvta_tipo='`+fcvta_tipo+`', fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_usuario_mod=`+fcus_id+`, fccl_id=`+fccl_id+`, fcvta_flete=`+fcvta_flete+`, fcvta_fecha_flete='`+fcvta_fecha_flete+`', fcvta_observacion='`+fcvta_observacion+`', fcvta_puntos='`+fcvta_puntos+`' WHERE fcvta_id=`+fcvta_id+`;
                    `;
                    //console.log('query edit: ' + query)
                    //--Actualizar información del venta--//
                    mysqlConnection.query(query, (err, rows)=>{
                        if(err){
                            console.log('err edit vta: ' + err)
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar venta!",
                                error: err
                            })  
                        }
                        //console.log('venta modificada ok!')
                        //--Eliminar detalle de ventas---
                        mysqlConnection.query("Delete From fc_det_ventas Where fcvta_id="+ fcvta_id, (err, drows)=>{
                            if(err){
                                //console.log('error al eliminar detalle vta: ' + err)
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al eliminar detalle de factura de venta!",
                                    error: err
                                })  
                            }
                            //console.log('det venta eliminada ok!')
                            //--Registrar detalle de productos--//
                            dataProducts.forEach((detPro) => {
                                mysqlConnection.query("INSERT INTO fc_det_ventas (fcdv_cantidad, fcdv_precio_costo, fcdv_precio_venta, fcdv_precio_ventaf, fcdv_importe, fcdv_pcdescuento, fcdv_vdescuento, fcdv_entrega, fcdv_fecha_mod, fcpr_id, fcvta_id, fcal_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precioc, detPro.preciovta, detPro.precio, detPro.importe, detPro.pcdescln, detPro.vdescln, detPro.entrega, detPro.id, fcvta_id, detPro.idalm], (err, rowsd)=>{
                                    if(err){
                                        console.log('err al registrar detalle vta: ' + err)
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar detalle de factura de venta!",
                                            error: err
                                        }); 
                                    }     
                                });
                            });
                             return res.status(200).send({
                                status: "Success",
                                message: "Se registró la venta correctamente!"
                            });
                            /*let tiporig = vta[0].tipo;
                            // Validar si se paga al crédito o contado //
                            if(fcvta_tipo == 'Contado'){
                                if(tiporig == 'Crédito'){   
                                    //--venta originalmente al crédito y se modifica a contado, se procede a actualizar saldo actual del cliente
                                    mysqlConnection.query("Update fc_clientes Set fccl_credito_actual="+new_credito+" Where fccl_id="+ fccl_id, (err, rowscl)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al actualizar estado actual del cliente!",
                                                error: err
                                            });  
                                        }
                                        return res.status(200).send({
                                            status: "Success",
                                            message: "Se registró la venta correctamente!"
                                        });
                                    });
                                }else{
                                    //--venta al contado originalmente y despues de modificar
                                    return res.status(200).send({
                                        status: "Success",
                                        message: "UPDATE 3 Se actualizó la venta correctamente!"
                                    });
                                }
                            }else{
                                //--Crédito, actualizar saldo actual del cliente
                                mysqlConnection.query("Update fc_clientes Set fccl_credito_actual="+new_credito+" Where fccl_id="+ fccl_id, (err, rowscl)=>{
                                    if(err){
                                        console.log(err)
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al actualizar estado actual del cliente!",
                                            error: err
                                        });  
                                    }
                                    return res.status(200).send({
                                        status: "Success",
                                        message: "UPDATE 4 Se actualizó la venta correctamente!"
                                    });
                                });
                            } */
                        });        
                    }); 
                }
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La venta "+params.fcvta_id+" no está registrada!"
                });  
            }
        });
    },
    //--Actualización de una venta al cobrar una factura--//
    upCobro: (req, res) => {
		//--Recoger datos del venta
		const params = req.body;
        //console.log("idfactura: " + params.fcvta_id)
        //--Comprobar si venta existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_ventas WHERE fcvta_id = "+params.fcvta_id+" and fcvta_estado=1;", (err, vta)=>{
            if(err){
                //console.log('error det: ' + JSON.stringify(err))
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar venta específica!"
                });  
            }
            //console.log("todo ok")
            if (vta.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de venta
                let vpuntos=0;
                const {tpago,tventa, tefectivo, fcvta_id, fcvta_numero, ttdebito, ttcredito, ttransf, fcus_id, datasar, cajero, puntos, idcliente} = params;
                if(!Number.isNaN(puntos)){
                    console.log('falso')
                    vpuntos=0;
                }else{
                    console.log('verdadero')
                    vpuntos=puntos;
                }
                let querycb="";
                if(!cajero || cajero == ''){
                    cajero = fcus_id;
                }
                
                //--Validar tipo de pago--//
                if(tpago == 1){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo=0,fcvta_tar_debito=0,fcvta_tar_credito=0,fcvta_transferencia=0,fcvta_cheque=0,fcvta_efectivo_recibido="+tefectivo+", fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago > 1 && tpago <= 5){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo=0,fcvta_tar_debito=0,fcvta_tar_credito=0,fcvta_transferencia=0,fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 6){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo="+tefectivo+",fcvta_tar_debito="+ttdebito+",fcvta_tar_credito=0,fcvta_transferencia=0,fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 7){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo="+tefectivo+",fcvta_tar_debito=0,fcvta_tar_credito="+ttcredito+",fcvta_transferencia=0,fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 8){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo="+tefectivo+",fcvta_tar_debito=0,fcvta_tar_credito=0,fcvta_transferencia="+ttransf+",fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 9){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo=0,fcvta_tar_debito="+ttdebito+",fcvta_tar_credito="+ttcredito+",fcvta_transferencia=0,fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 10){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo=0,fcvta_tar_debito="+ttdebito+",fcvta_tar_credito=0,fcvta_transferencia="+ttransf+",fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else if(tpago == 11){
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo=0,fcvta_tar_debito=0,fcvta_tar_credito="+ttcredito+",fcvta_transferencia="+ttransf+",fcvta_cheque=0,fcvta_estado=2, fctp_id="+tpago+" WHERE fcvta_id="+fcvta_id
                }else{
                    //--Venta al crédito
                    querycb = "UPDATE fc_ventas SET fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_num_puntos="+vpuntos+", id_cajero="+cajero+",fcvta_numero='"+fcvta_numero+"',fcvta_efectivo_recibido=0,fcvta_efectivo=0,fcvta_tar_debito=0,fcvta_tar_credito=0,fcvta_transferencia=0,fcvta_cheque=0,fcvta_estado=2, fctp_id=0, fcvta_fecha_pago_credito=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcvta_id="+fcvta_id ;
                    //--actualizar saldo actual del cliente
                    //console.log('total: ' + tventa)
                    //console.log('idcliente: ' + idcliente)
                    mysqlConnection.query("Update fc_clientes Set fccl_credito_actual=fccl_credito_actual+"+tventa+", fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+ idcliente, (err, rowscl)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar estado actual del cliente!",
                                error: err
                            });  
                        }
                        console.log('se actualizó correctamente el saldo del cliente')
                    });

                }
                //--Actualizar información del venta--//
                mysqlConnection.query(querycb, (err, upvta)=>{
                    if(err){
                        //console.log('error al actualizar cobro: ' + err)
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al cobrar factura de venta!",
                            error: err
                        }); 
                    }
                    //--Validar si se maneja facturación SAR
                    if(datasar=='Si'){
                        //--Actualizar información de la facturación SAR--//
                        mysqlConnection.query("Update fc_datos_facturacion Set fcdf_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcdf_correlativo=fcdf_correlativo+1, fcdf_fact_dispon=fcdf_fact_dispon-1", (err, upfact)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al actualizar datos de facturación de la SAR!",
                                    error: err
                                }); 
                            }
                        });
                    }
                    //--Recorrer detalle de venta para luego ingresar kardex 
                    let querycn = `
                    SELECT f.fcvta_tipo tipo, f.fcvta_subtotal sub, f.fcvta_isv isv, f.fcvta_total tot, IFNULL(f.fcvta_num_puntos,0) puntos, f.fcvta_efectivo_recibido efectivo, d.fcdv_id id, d.fcdv_cantidad cant, d.fcdv_precio_costo precioc, d.fcdv_precio_ventaf preciov, d.fcdv_importe importe, 
                    d.fcpr_id idp, d.fcal_id almz, p.fcpr_codigo codigo, p.fcpr_nombre producto, d.fcvta_id idv, d.fcal_id idalm, l.fccl_nombre_completo cliente, l.fccl_rtn rtn, l.fccl_direccion direc, (SELECT fcdf_cai From fc_datos_facturacion) cai, (SELECT concat(fcdf_rango_min,' al ',fcdf_rango_max)  
                    From fc_datos_facturacion) rango, (SELECT fcdf_fecha_limite From fc_datos_facturacion) flim, f.fcvta_numero fact, f.fcvta_descuento desct, f.fcus_id, f.id_cajero, f.fcvta_tipo tventa, u.fcus_nombre vendedor, (select fcus_nombre from fc_usuarios where fcus_id=f.id_cajero) cajero, a.fcal_nombre almacen, IF((select codigo from codigos_bodega where codigo=p.fcpr_id),"Si", "No") bodg
                    FROM fc_ventas f Inner Join fc_det_ventas d On f.fcvta_id=d.fcvta_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id 
                    Inner Join fc_clientes l on l.fccl_id=f.fccl_id Inner Join fc_usuarios u On u.fcus_id=f.fcus_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id WHERE d.fcdv_entrega != 'De' and d.fcvta_id=`+fcvta_id+`;
                    `;
                    mysqlConnection.query(querycn, (err, dvta)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al crear detalle de venta para impresión!"
                            });  
                        }
                        const queryk = `
                            INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fckx_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
                        `;
                        //console.log('antes de kardex: ' + JSON.stringify(dvta))
                        //-- Recorrer detalle de productos de la venta
                        for(let prod in dvta){
                            let rowp = dvta[prod];
                            /**Registrar kardex del detalle de la compra */  
                            mysqlConnection.query(queryk, ['Venta', '-', rowp.cant, rowp.precioc, rowp.preciov, rowp.id, rowp.idp, rowp.almz, fcus_id], (err, rowsk)=>{
                                if(err){
                                    //console.log('errr kardex: ' + err)
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar kardex de producto!",
                                        error: err
                                    })  
                                }
                                let query="select fcal_id idalm, (SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0))) stock From fc_kardex Where fcpr_id="+rowp.idp+" And fckx_cantidad > 0 Group By fcal_id;"

                                //** Calcular stock por producto y por almacén */
                                mysqlConnection.query(query, (err, rowstk)=>{
                                    if(err){
                                        //console.log('Error al al calcular stock por producto y almacén: ' + err)
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al calcular stock por producto y almacén!",
                                            error: err
                                        })  
                                    }
                                    //console.log('almacenes con stock: ' + JSON.stringify(rowstk))
                                    //--Recorrer totales por almacén--
                                    rowstk.forEach((rowpr) => {
                                        //console.log('stock almacen: ' + JSON.stringify(rowpr))
                                        // Actualizar stock por almacen y producto //
                                        mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [rowpr.stock, rowp.idp, rowpr.idalm], (err, rowspa)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al actualizar stock por producto y almacén!",
                                                    error: err
                                                })  
                                            }
                                            //console.log("almacen actualizado: " + rowpr.idalm + " stock: " + rowpr.stock + " producto: " + rowp.idp)
                                        });
                                    });
                                });
                            }); 
                        }
                        //console.log('consulta: ' + JSON.stringify(dvta))
                        return res.status(200).send({
                            status: "Success",
                            message: "COBRADA, Se actualizó la venta correctamente!",
                            detalle: dvta
                        });
                    });
                });
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La venta "+params.fcvta_id+" no está registrada!"
                });  
            }
        });
    },
    //--Registrar devolución de pago por devolución de venta--// 
    updatedev: (req, res) => { 
        const params = req.body;
 
        const {userpago, idevta, idvta} = params;

		mysqlConnection.query("Update fc_dev_ventas Set fcrv_estado = 'Pagada', fcrv_fecha_pago=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcrv_user_pago=?, fcrv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcrv_id=?", [userpago, idevta], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar estado de devolución de venta!"
                })  
            }
            //--Verificar si devolución se pago por completo o parcialmente
            mysqlConnection.query("Select fcrv_tipo tipo from fc_dev_ventas Where fcvta_id=?", [idvta], (err, rowsdv)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar estado de factura de venta!"
                    })  
                }
                if(rowsdv[0].tipo == 'completa'){
                    //--Actualizar estado de la venta a 4 (devuelta)
                    mysqlConnection.query("Update fc_ventas Set fcvta_estado = 4, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?", [idvta], (err, rowsv)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar estado de factura de venta!"
                            })  
                        }
                        return res.status(200).send({
                            status: "Success"
                        });
                    });
                }else{
                    //--Devolución parcial no se cambia el estado a factura de venta
                    return res.status(200).send({
                        status: "Success"
                    });
                }
            });  
        });
    },
    //--Registrar un nuevo cierre de venta--//
    cierre: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;

        //-- Crear objeto de venta
        const {tventa, tcontado, tcredito, tefectivo, ttarjdeb, ttarjcred, ttransf, tcheque, tcompras, fcus_id, idcajaini} = params;

        const query = `
            INSERT INTO fc_cierre_ventas (fccv_fecha, fccv_total, fccv_total_contado, fccv_total_credito, fccv_total_efectivo, fccv_total_tarjetas_debito, fccv_total_tarjetas_credito, fccv_total_transferencias, fccv_total_cheques, fccv_tcompras, fccv_fecha_mod, fcus_id, fccj_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
        `;
        mysqlConnection.query(query, [tventa, tcontado, tcredito, tefectivo, ttarjdeb, ttarjcred, ttransf, tcheque, tcompras, fcus_id, idcajaini], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar cierre de venta diario!",
                    error: err
                });  
            }
            //--Las ventas al contado/credito registradas no cobradas se dejan como cerradas estado=3--
            mysqlConnection.query("SELECT * FROM fc_ventas Where DATE(fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and fcvta_tipo in ('Contado','Crédito') and fcvta_estado=1;", (error, rowsf)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al listar facturas de venta no cobradas!"
                    })  
                }
                if(rowsf.length > 0){
                    mysqlConnection.query("Update fc_ventas Set fcvta_estado=3, fctp_id=0, fcvta_efectivo=0,fcvta_tar_debito=0,fcvta_tar_credito=0,fcvta_transferencia=0,fcvta_cheque=0,fcvta_efectivo_recibido=0, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where DATE(fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and fcvta_tipo='Contado' and fcvta_estado=1;", (error, rowsc)=>{
                        if(error){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al cerrar ventas no cobradas!"
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se registró el cierre de venta diario correctamente!"
                        });
                    });
                }else{
                    return res.status(200).send({
                        status: "Success",
                        message: "Se registró el cierre de venta diario correctamente!"
                    });
                }
            });
        });
	},
    //--Registrar una nueva devolución de venta--//
    savedv: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const dataProducts = params.detVenta;

        //-- Crear objeto de venta
        const {vdevolver, totalorg, tipof, clif, fcrv_estado, fcvta_id, tipoDev, fcus_id} = params;

        const query = `
            INSERT INTO fc_dev_ventas (fcrv_fecha, fcrv_valor, fcrv_estado, fcrv_tipo, fcrv_fecha_mod, fcvta_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
        `;
        mysqlConnection.query(query, [vdevolver, fcrv_estado, tipoDev, fcvta_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar la devolución de venta!",
                    error: err
                });  
            }
            //--Verificar si es credito
            //console.log('valida credito')
            if(tipof=="Crédito"){
                //console.log('vdevolver: ' + vdevolver)
                mysqlConnection.query("Update fc_clientes Set fccl_credito_actual=(fccl_credito_actual-?), fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fccl_id=?;", [vdevolver, clif], (err, rowsupc)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar saldo de cliente!",
                            error: err
                        });  
                    }
                });
            }
            //console.log('sale credito')

            if(totalorg > vdevolver){
                //--Devolución parcial
                //console.log('total org: ' + totalorg)
                //console.log('total devolver: ' + vdevolver)
                let nwtotal = totalorg - vdevolver;
                let calimp = nwtotal / 1.15;
                let nwisv = nwtotal - calimp;
                let nwsub = nwtotal - nwisv;
                //--PENDIENTE CALCULAR EL NUEVO DESCUENTO*********
                //--Actualizar totales de la factura
                mysqlConnection.query("Update fc_ventas set fcvta_subtotal=?, fcvta_isv=?, fcvta_total=?, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?;", [nwsub, nwisv, nwtotal, fcvta_id], (err, rowsupv)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar total de la factura que se devuelve!",
                            error: err
                        });  
                    }
                    //--Registrar devolución en kardex--//
                    const queryk = `
                        INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fckx_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
                    `;
                    /** Validar */
                    let rskdx=0;
                    dataProducts.forEach((detPro) => {
                        let devpro = detPro.devprod; 
                        //** si producto en el detalle de venta esta marcado como 'Si' se registra en kardex */
                        if(devpro != 'No'){
                            rskdx=1;
                            if(devpro == 'Si'){
                                //--Actualizar detalle de la venta cantidad devuelta completa--
                                mysqlConnection.query("Update fc_det_ventas set fcdv_entrega='De', fcdv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcdv_id=?;", [detPro.idet], (err, rowsupdv)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al actualizar detalle de la factura que se devuelve!",
                                            error: err
                                        });  
                                    }
                                    /**Registrar kardex del detalle de la devolución */  
                                    mysqlConnection.query(queryk, ['Devolución', '+', detPro.cantidad, detPro.precioc, detPro.preciovta, detPro.idet, detPro.id, detPro.idalm, fcus_id], (err, rowsk)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al registrar kardex de producto!",
                                                error: err
                                            })  
                                        } 
                                        //** Calcular stock por producto y por almacén */
                                        mysqlConnection.query("select fcal_id idalm, (SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0))) stock From fc_kardex Where fcpr_id="+detPro.id+" And fckx_cantidad > 0 Group By fcal_id;", (err, rowstk)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al calcular stock por producto y almacén!",
                                                    error: err
                                                })  
                                            }
                                            //--Recorrer totales por almacén--
                                            rowstk.forEach((rowp) => {
                                                // Actualizar stock por almacen y producto //
                                                mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [rowp.stock, detPro.id, rowp.idalm], (err, rowspa)=>{
                                                    if(err){
                                                        return res.status(500).send({
                                                            status: "Error",
                                                            message: "Error al actualizar stock por producto y almacén!",
                                                            error: err
                                                        })  
                                                    }
                                                });
                                            });
                                        });  
                                    });
                                });
                            }else{
                               //--Actualizar detalle de la venta cantidad no se devuelve completa--
                               mysqlConnection.query("Update fc_det_ventas set fcdv_entrega='Dep', fcdv_cantidad=(fcdv_cantidad-?), fcdv_importe=?, fcdv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcdv_id=?;", [detPro.cantidad, detPro.importe, detPro.idet], (err, rowsupdv)=>{
                                if(err){
                                    //console.log(err)
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al actualizar detalle de la factura que se devuelve!",
                                        error: err
                                    });  
                                }
                                /**Registrar kardex del detalle de la devolución */  
                                mysqlConnection.query(queryk, ['Devolución', '+', detPro.cantidad, detPro.precioc, detPro.preciovta, detPro.idet, detPro.id, detPro.idalm, fcus_id], (err, rowsk)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar kardex de producto!",
                                            error: err
                                        })  
                                    } 
                                    //** Calcular stock por producto y por almacén */
                                    mysqlConnection.query("select fcal_id idalm, (SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0))) stock From fc_kardex Where fcpr_id="+detPro.id+" And fckx_cantidad > 0 Group By fcal_id;", (err, rowstk)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al calcular stock por producto y almacén!",
                                                error: err
                                            })  
                                        }
                                        //--Recorrer totales por almacén--
                                        rowstk.forEach((rowp) => {
                                            // Actualizar stock por almacen y producto //
                                            mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [rowp.stock, detPro.id, rowp.idalm], (err, rowspa)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al actualizar stock por producto y almacén!",
                                                        error: err
                                                    })  
                                                }
                                            });
                                        });
                                    });  
                                });
                            });  
                            }
                        }
                    }); 
                    if(rskdx==1){
                        return res.status(200).send({
                            status: "Success",
                            message: "Devolución de venta realizada correctamente!"
                        }); 
                    }
                });
            }else{
                //--Devolución completa
                 mysqlConnection.query("Update fc_ventas set fcvta_estado=4, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?;", [fcvta_id], (err, rowsupv)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar estado de devuelta a la factura de venta!",
                            error: err
                        });  
                    }
                    mysqlConnection.query("Update fc_det_ventas set fcdv_entrega='De', fcdv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?;", [fcvta_id], (err, rowsupv)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar estado de entrega a detalle de venta!",
                                error: err
                            });  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Devolución de venta realizada correctamente!"
                        });
                     });
                });
            }
         });
    },
    //--Información de una venta específica--//
    show: (req, res) => { 
        let idvta = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_ventas p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Inner Join fc_clientes c On p.fccl_id=c.fccl_id Where p.fcvta_id="+idvta, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        });
    },
    //--Información del detalle de una venta específica--//
    showd: (req, res) => { 
        let idvta = req.params.id;

        let query=`
            SELECT d.fcdv_id idet, d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdv_precio_costo precioc, d.fcdv_precio_venta preciovta, d.fcdv_precio_ventaf precio, d.fcdv_cantidad cantidad, d.fcdv_importe importe, 
            d.fcdv_pcdescuento pdesc, d.fcdv_pcdescuento pcdescln, d.fcdv_vdescuento vdescln, d.fcal_id idalm, a.fcal_nombre almacen, d.fcdv_entrega entrega FROM fc_det_ventas d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner 
            Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcvta_id=`+idvta+` and d.fcdv_entrega != 'De' Order by p.fcpr_nombre
        `;
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de factura de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una venta específica--//
    showvtac: (req, res) => { 
        let idvta = req.params.id;

        let query=`
            SELECT f.fcvta_numero idfc, date_format(f.fcvta_fecha, '%d/%m/%Y') cfecha, f.fcvta_fecha fecha, f.fcvta_subtotal sub, f.fcvta_isv isv, f.fcvta_total tot, f.fcvta_descuento desct, 
            IFNULL(f.fcvta_num_puntos,0) puntos, f.fcvta_efectivo_recibido efectivo, (f.fcvta_efectivo_recibido-f.fcvta_total) cambio, d.fcdv_cantidad cant, d.fcdv_precio_ventaf pventa,
            p.fcpr_codigo codigo, p.fcpr_nombre producto, UCASE(l.fccl_nombre_completo) cliente, l.fccl_rtn rtn, l.fccl_telefono telfcli, IFNULL(l.fccl_direccion_envio,
            l.fccl_direccion) direc,  d.fcdv_importe importe, (select fcus_nombre from fc_usuarios where fcus_id=f.fcus_id) vendedor, (select fcus_nombre from fc_usuarios where fcus_id=f.id_cajero) cajero, f.fcvta_tipo tventa, a.fcal_nombre almacen 
            FROM fc_ventas f Inner Join fc_det_ventas d On f.fcvta_id=d.fcvta_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id 
            Inner Join fc_clientes l on l.fccl_id=f.fccl_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id WHERE f.fcvta_id=`+idvta+` and d.fcdv_entrega != 'De' order by p.fcpr_nombre
        `;
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de factura de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una venta específica pendiente de entrega--//
    showde: (req, res) => { 
        let idvta = req.params.id;

        let query=`
            SELECT d.fcdv_id idet, d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdv_precio_costo precioc, d.fcdv_precio_venta preciovta, d.fcdv_precio_ventaf precio, d.fcdv_cantidad cantidad, d.fcdv_importe importe,
            (d.fcdv_pcdescuento * 100) pdesc, d.fcdv_pcdescuento pcdescln, d.fcdv_vdescuento vdescln, d.fcal_id idalm, a.fcal_nombre almacen, d.fcdv_entrega entrega, (select IFNULL(SUM(fcdhe_cant_entrega),0) from fc_det_entrega_productos 
            where fcdv_id=d.fcdv_id) entregado, (d.fcdv_cantidad - (select IFNULL(SUM(fcdhe_cant_entrega),0) from fc_det_entrega_productos where fcdv_id=d.fcdv_id)) pendiente FROM fc_det_ventas d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id 
            Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcvta_id=`+idvta+` and d.fcdv_entrega != 'De' Order by p.fcpr_nombre
        `;
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de factura de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    showdpdf: (req, res) => { 
        let idvta = req.params.id;

        let query=`
            SELECT p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdv_cantidad cantidad, a.fcal_nombre almacen FROM fc_det_ventas d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcvta_id=`+idvta+` and d.fcdv_entrega='Si' Order by p.fcpr_nombre
        `;
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de factura de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una venta específica para devolución--//
    showdv: (req, res) => { 
        let idvta = req.params.num;
        //--Verificar que numero de factura exista
        mysqlConnection.query("Select fcvta_estado sts From fc_ventas where fcvta_id="+idvta, (err, rowsv)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar factura específica!"
                })  
            }
            if(rowsv.length > 0){
                let stsvta = rowsv[0].sts;

                if(stsvta == 1){
                    //--Id de factura registrada sin cobrar--
                    return res.status(200).send({
                        status: "Success",
                        type: "Registrada"
                    });
                }else{
                    let query=`
                        SELECT v.fcvta_id idvta, v.fcvta_total totalf, v.fcvta_tipo tipof, v.fccl_id clif, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot, concat('L. ', format(v.fcvta_descuento,2)) vdesc, 
                        d.fcdv_id idet, d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdv_entrega entrega, d.fcdv_precio_costo precioc, d.fcdv_precio_venta preciovta, d.fcdv_precio_ventaf precio, d.fcdv_cantidad cantidad, d.fcdv_importe importe, 
                        (d.fcdv_pcdescuento * 100) pdesc, d.fcdv_pcdescuento pcdescln, d.fcdv_vdescuento vdescln, d.fcal_id idalm, a.fcal_nombre almacen, 'Si' devprod, d.fcdv_cantidad cantdev FROM fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner 
                        Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where v.fcvta_numero=`+idvta+` and d.fcdv_entrega != 'De' Order by p.fcpr_nombre
                    `;
                
                    mysqlConnection.query(query, (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al listar detalle de factura de venta!"
                            })  
                        }
                        if(rows.length > 0){
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok",
                                sale: rows
                            });  
                        }else{
                            return res.status(200).send({
                                status: "Success",
                                type: "Empty"
                            });  
                        }     
                    });
                }
            }else{
                //--Id de factura no encontrado--
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
         });
    },
    //--Información de facturas al crédito pendientes de pago--//
    showfcpend: (req, res) => { 
        const params = req.body;
        const {filtro, fechai, fechaf, codCli, idsuc} = params;
        let query=``;
        
        if(filtro == 'All'){
            query=`Select v.fcvta_id ID, v.fcvta_numero NO_FACTURA, date_format(v.fcvta_fecha, '%d/%m/%Y') CFECHA, v.fcvta_fecha FECHA, UCASE(c.fccl_nombre_completo) CLIENTE, concat('L. ', format(v.fcvta_descuento,2)) DESCUENTO, concat('L. ', format(v.fcvta_subtotal,2)) SUBTOTAL, concat('L. ', format(v.fcvta_isv,2)) ISV, concat('L. ', format(v.fcvta_total,2)) TOTAL, c.fccl_credito_actual credact, c.fccl_saldo_positivo salpos, concat('L. ',c.fccl_saldo_positivo) csalpos, v.fcvta_total ftotal, case when c.fccl_saldo_positivo >= v.fcvta_total then 1 else 0 end liq,  v.fccl_id idcli, DATEDIFF(DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)), DATE(v.fcvta_fecha_pago_credito)) ndias From fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id = u.fcus_id Where u.fcsu_id=`+idsuc+` and v.fcvta_estado=2 and v.fcvta_tipo='Crédito' and DATE(v.fcvta_fecha) Between Date('`+fechai+`') and Date('`+fechaf+`') Order By v.fcvta_fecha, v.fccl_id;`;
        }else{
            query=`Select v.fcvta_id ID, v.fcvta_numero NO_FACTURA, date_format(v.fcvta_fecha, '%d/%m/%Y') CFECHA, v.fcvta_fecha FECHA, UCASE(c.fccl_nombre_completo) CLIENTE, concat('L. ', format(v.fcvta_descuento,2)) DESCUENTO, concat('L. ', format(v.fcvta_subtotal,2)) SUBTOTAL, concat('L. ', format(v.fcvta_isv,2)) ISV, concat('L. ', format(v.fcvta_total,2)) TOTAL, c.fccl_credito_actual credact, c.fccl_saldo_positivo salpos, concat('L. ',c.fccl_saldo_positivo) csalpos, v.fcvta_total ftotal, case when c.fccl_saldo_positivo >= v.fcvta_total then 1 else 0 end liq,  v.fccl_id idcli, DATEDIFF(DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)), DATE(v.fcvta_fecha_pago_credito)) ndias From fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id = u.fcus_id Where u.fcsu_id=`+idsuc+` and v.fcvta_estado=2 and v.fcvta_tipo='Crédito' and DATE(v.fcvta_fecha) Between Date('`+fechai+`') and Date('`+fechaf+`') and v.fccl_id=`+codCli+` Order By v.fcvta_fecha, v.fccl_id;`;
        }
        
        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar facturas al credito pendientes de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una venta al crédito pendiente de pago de un cliente específico--//
    showvta: (req, res) => { 
        let idvta = req.params.id;

        let query=`
            Select v.fcvta_id ID, v.fcvta_numero NO_FACTURA, UCASE(c.fccl_nombre_completo) CLIENTE, date_format(v.fcvta_fecha, '%d/%m/%Y') cfecha, DATE(v.fcvta_fecha) FECHA, concat('L. ', format(v.fcvta_descuento,2)) DESC_FACTURA, concat('L. ', format(v.fcvta_subtotal,2)) SUBTOTAL, 
            concat('L. ', format(v.fcvta_isv,2)) ISV, concat('L. ', format(v.fcvta_total,2)) TOTAL, p.fcpr_codigo CODIGO, p.fcpr_nombre PRODUCTO, d.fcdv_cantidad CANTIDAD, d.fcdv_vdescuento DESCUENTO, d.fcdv_precio_ventaf PRECIO, d.fcdv_importe IMPORTE, a.fcal_nombre almacen 
            From fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_almacenes a on d.fcal_id=a.fcal_id Where v.fcvta_id=`+idvta+` and d.fcdv_entrega != 'De' Order By p.fcpr_nombre;
        `;
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de factura de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de todas las ventas por rango de fecha--//
    showfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

		mysqlConnection.query("SELECT * FROM fc_ventas Where fcvta_fecha Between '"+fhi+"' And '"+fhf+"' ORDER BY fcvta_fecha limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }     
        });
    },
    //--Información del total de las ventas por rango de fecha--//
    showtfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

        mysqlConnection.query("SELECT sum(fcvta_total) total FROM fc_ventas Where fcvta_fecha Between '"+fhi+"' And '"+fhf+"' ;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas!"
                })  
            }
            let totcpra =0;

            if(rows.length > 0){
                totcpra = rows[0].total;
            }

            return res.status(200).send({
                status: "Success",
                sale: totcpra
            });        
        });
    },
    //--Información de todas las ventas registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_ventas ORDER BY fcvta_fecha limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }       
        });
    },
    //--Información de todas las ventas registradas--//
    showvr: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT v.*, case when v.fcvta_estado=1 then 'Registrada' else 'Cobrada' end estado, concat('L. ', format(fcvta_subtotal,2)) vsub, concat('L. ', format(fcvta_isv,2)) visv, concat('L. ', format(fcvta_total,2)) vtot, concat('L. ', format(fcvta_descuento,2)) vdesc, c.fccl_nombre_completo cliente, u.fcus_nombre usuario FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On u.fcus_id=v.fcus_id Where Date(v.fcvta_fecha)=Date(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and u.fcsu_id="+idsuc+" and v.fcvta_estado != 3 order by v.fcvta_fecha desc;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Información de todas las ventas al credito pendientes de pago--//
    showvcr: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT v.*, case when v.fcvta_estado=1 then 'Registrada' else 'Cobrada' end estado, concat('L. ', format(fcvta_subtotal,2)) vsub, concat('L. ', format(fcvta_isv,2)) visv, concat('L. ', format(fcvta_total,2)) vtot, concat('L. ', format(fcvta_descuento,2)) vdesc, c.fccl_nombre_completo cliente, u.fcus_nombre usuario FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On u.fcus_id=v.fcus_id Where v.fcvta_tipo='Crédito' and v.fcvta_estado IN (1,2) and u.fcsu_id="+idsuc+" order by v.fcvta_fecha desc;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas al crédito!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Información de cierre de ventas diario--//
    showcr: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT * FROM fc_cierre_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Where DATE(v.fccv_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and u.fcsu_id="+idsuc+";", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cierre de ventas!"
                })  
            }
            if(rows.length > 0){
                //--Devolver ultimos cierres
                mysqlConnection.query("SELECT * FROM fc_cierre_ventas Order By fccv_fecha desc limit 10000;", (error, rowsc)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al listar cierre de ventas!"
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        sale: rowsc
                    }); 
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Información de ventas cobradas del dia--//
    showcb: (req, res) => {
        let idsuc = req.params.ids;
	    mysqlConnection.query("SELECT v.*, concat('L. ', format(fcvta_subtotal,2)) vsub, concat('L. ', format(fcvta_isv,2)) visv, concat('L. ', format(fcvta_total,2)) vtot, concat('L. ', format(fcvta_descuento,2)) vdesc, c.fccl_nombre_completo cliente, t.fctp_nombre tpago, u.fcus_nombre usuario FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_tipos t On v.fctp_id=t.fctp_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Where DATE(v.fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and v.fcvta_estado=2 and u.fcsu_id="+idsuc+" Order by v.fctp_id, v.fccl_id;", (error, rows)=>{        
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas cobradas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Abonos del dia por cajero
    showabn: (req, res) => {
        let idsuc = req.params.ids;
	    mysqlConnection.query("Select u.fcus_nombre cajero, Sum(a.fcab_monto) total From fc_abonos a Inner Join fc_usuarios u On a.fcus_id=u.fcus_id Where u.fcsu_id="+idsuc+" and Date(a.fcab_fecha) = Date(DATE_SUB(NOW(), INTERVAL 6 HOUR)) Group By a.fcus_id;", (error, rows)=>{        
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al sumar abonos del dia por cajero!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    abono: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Información de las cotizaciones de venta de un usuario específico--//
    showus: (req, res) => { 
        let idusr = req.params.id, query='';

        if(idusr > 0 ){
            query="SELECT v.*, concat('L. ', format(fcvta_subtotal,2)) vsub, concat('L. ', format(fcvta_isv,2)) visv, concat('L. ', format(fcvta_total,2)) vtot, concat('L. ', format(fcvta_descuento,2)) vdesc, c.fccl_nombre_completo cliente, v.fcus_id usuario FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Where DATE(v.fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) order by v.fcvta_fecha desc;";
        }else{
            query="SELECT v.*, concat('L. ', format(fcvta_subtotal,2)) vsub, concat('L. ', format(fcvta_isv,2)) visv, concat('L. ', format(fcvta_total,2)) vtot, concat('L. ', format(fcvta_descuento,2)) vdesc, c.fccl_nombre_completo cliente, u.fcus_nombre usuario FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Where DATE(v.fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) order by v.fcvta_fecha desc;"; 
        }
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotizaciones de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de la tabla tipos--//
    showtp: (req, res) => {   
        let mod = req.params.md; 

		mysqlConnection.query("SELECT fctp_id id, fctp_nombre nombre FROM fc_tipos Where fctp_modulo='"+mod+"' Order By fctp_id;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar venta!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                sale: rows
            });   
        });
    },
    //--Información de devoluciones de venta no pagadas al cliente--//
    showdvta: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("Select v.fcvta_id idfac, v.fcvta_fecha fechav, v.fcvta_numero codvta, d.fcrv_id id, d.fcrv_fecha fechad, c.fccl_nombre_completo cliente, d.fcrv_valor valor From fc_dev_ventas d Inner Join fc_ventas v On d.fcvta_id=v.fcvta_id Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Where u.fcsu_id="+idsuc+" and d.fcrv_estado='Registrada' and date(d.fcrv_fecha) = date(DATE_SUB(NOW(), INTERVAL 6 HOUR)) Order by d.fcrv_fecha;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar devoluciones pendientes de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });   
            }
        });
    },
    //--Información de devoluciones de venta pagadas al cliente--//
    showdvtap: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("Select v.fcvta_id idfac, v.fcvta_fecha fechav, v.fcvta_numero codvta, d.fcrv_id id, d.fcrv_fecha fechad, c.fccl_nombre_completo cliente, d.fcrv_valor valor From fc_dev_ventas d Inner Join fc_ventas v On d.fcvta_id=v.fcvta_id Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Where d.fcrv_estado='Pagada' and date(d.fcrv_fecha) = date(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and u.fcsu_id="+idsuc+" Order by d.fcrv_fecha;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar devoluciones pagadas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });   
            }
        });
    },
    //--Información de la caja--//
    showcj: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT c.fccj_id idc, c.fccj_monto monto FROM fc_caja c Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where DATE(c.fccj_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and u.fcsu_id="+idsuc+";", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar monto de caja!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    total: rows[0].monto,
                    idcaja: rows[0].idc
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });   
            }
        });
    },
     //--Total general para paneles globales de dashboard 
     showtpndh: (req, res) => {
        let queryc = ''; 
        let idsuc = req.params.ids; 
        queryc = `
            Select c1.totpv, c2.totpro, c3.totcli, c4.totvta From (Select Count(*) totpv From fc_proveedores Where fcpv_estado='Habilitado') c1 
            Join (Select Count(*) totpro From fc_productos Where fcpr_estado='Habilitado') c2 
            join (Select Count(*) totcli From fc_clientes Where fccl_estado='Habilitado') c3 
            join (Select Count(v.fcvta_id) totvta From fc_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Where v.fcvta_estado=2 and DATE(v.fcvta_fecha)=DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and u.fcsu_id=`+idsuc+`) c4
        `;
		mysqlConnection.query(queryc, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar totales globales!"
                })  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Total general de ventas
    showtvdh: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("Select SUM(IF(v.fctp_id>0,v.fcvta_total,0)) tcont, (SUM(IF(v.fctp_id=1, v.fcvta_total, 0)) + SUM(v.fcvta_efectivo)) tefec, SUM(v.fcvta_tar_debito) ttadeb, SUM(v.fcvta_tar_credito) ttacred, SUM(v.fcvta_transferencia) ttran, SUM(IF(v.fctp_id=0, fcvta_total, 0)) tcredito From fc_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Where u.fcsu_id="+idsuc+" and DATE(v.fcvta_fecha) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and v.fcvta_estado in (2,5);", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar total de ventas!"
                })  
            }
            /** Sumar crédito cobrado del dia */
            mysqlConnection.query("Select sum(v.fcvta_total) total from fc_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id where DATE(v.fcvta_fecha_pago_credito) = DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and v.fcvta_estado=5 and v.fcvta_tipo='Crédito' and u.fcsu_id="+idsuc+";", (error, rowsc)=>{
                if(rows.length > 0){
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        sale: rows,
                        salec: rowsc
                    });   
                }else{
                    return res.status(200).send({
                        status: "Success",
                        type: "Empty"
                    }); 
                }  
            });     
        });
    },
    //--Total ventas por cajero--
    showtvcj: (req, res) => {
        let fecha = req.params.fh;
        let idsuc = req.params.ids;
        let query="select u.fcus_nombre cajero, sum(v.fcvta_total) total from fc_ventas v Inner Join fc_usuarios u On v.id_cajero=u.fcus_id where date(v.fcvta_fecha) = date('"+fecha+"') and v.fcvta_estado=2 and v.fcvta_tipo='Contado' and u.fcsu_id="+idsuc+" group by u.fcus_nombre order by u.fcus_nombre;";
        let queryc="select u.fcus_nombre cajero, sum(v.fcvta_total) total from fc_ventas v Inner Join fc_usuarios u On v.id_cajero=u.fcus_id where date(v.fcvta_fecha_pago_credito) = date('"+fecha+"') and v.fcvta_estado=5 and v.fcvta_tipo='Crédito' and u.fcsu_id="+idsuc+" group by u.fcus_nombre order by u.fcus_nombre;";
        
		mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al ventas al contado por cajero!"
                })  
            }
            mysqlConnection.query(queryc, (error, rowsc)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al sumar ventas al crédito por cajero!"
                    })  
                }
                if(rows.length > 0){
                    if(rowsc.length > 0){
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok1",
                            sale: rows,
                            salec: rowsc
                        });  
                    }else{
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok2",
                            sale: rows
                        });  
                    }
                }else{
                    return res.status(200).send({
                        status: "Success",
                        type: "Empty"
                    }); 
                }  
            });     
        });
    },
    //--Información de facturacion SAR--//
    showsar: (req, res) => {        
		mysqlConnection.query("SELECT * FROM fc_datos_facturacion", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                });  
            }     
        });
    },
    //--Total ventas en la presente semana
    showtweek: (req, res) => {
        let timc = req.params.tm;
        let idsuc = req.params.ids;

        let queryc = ''; 
        let fecha = new Date();
        let dia = fecha.getDay();

        if(timc == 'week'){
            //---Consulta para gráfico semanal--//
            if(dia > 0){
                //--Lunes a Sabado
                queryc = `
                    Select SUM(IF(DAYOFWEEK(v.fcvta_fecha)=1, v.fcvta_total, 0)) domingo, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=2, v.fcvta_total, 0)) lunes, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=3, v.fcvta_total, 0)) martes, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=4, v.fcvta_total, 0)) miercoles, 
                    SUM(IF(DAYOFWEEK(v.fcvta_fecha)=5, v.fcvta_total, 0)) jueves, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=6, v.fcvta_total, 0)) viernes, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=7, v.fcvta_total, 0)) sabado From fc_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id 
                    Where u.fcsu_id=`+idsuc+` and DATE(v.fcvta_fecha) >= DATE((date_sub(DATE_SUB(NOW(), INTERVAL 6 HOUR), interval (DAYOFWEEK(DATE_SUB(NOW(), INTERVAL 6 HOUR))-2) day))) and DATE(v.fcvta_fecha) <= DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and v.fcvta_estado in (2,5)
                `;
            }else{
                //--Domingo
                queryc = `
                    Select SUM(IF(DAYOFWEEK(v.fcvta_fecha)=1, v.fcvta_total, 0)) domingo, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=2, v.fcvta_total, 0)) lunes, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=3, v.fcvta_total, 0)) martes, 
                    SUM(IF(DAYOFWEEK(v.fcvta_fecha)=4, v.fcvta_total, 0)) miercoles, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=5, v.fcvta_total, 0)) jueves, SUM(IF(DAYOFWEEK(v.fcvta_fecha)=6, v.fcvta_total, 0)) viernes,
                    SUM(IF(DAYOFWEEK(v.fcvta_fecha)=7, v.fcvta_total, 0)) sabado From fc_ventas v Inner Join fc_usuarios u On v.fcus_id=u.fcus_id 
                    Where u.fcsu_id=`+idsuc+` and DATE(v.fcvta_fecha) >= DATE((date_sub(DATE_SUB(NOW(), INTERVAL 6 HOUR), interval 6 day))) and DATE(v.fcvta_fecha) <= DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and v.fcvta_estado in (2,5)
                `;
            }
        }
        //console.log('query: ' + queryc)
		mysqlConnection.query(queryc, (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar totales de ventas!"
                })  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Información de Fletes/Viajes--//
    showflete: (req, res) => {  
        const params = req.body;

        //-- Crear objeto de venta
        const {estado, cliente, fccl_id, idsuc} = params;

        let query=``;
        if(cliente == 'All'){
            /** Todos los clientes */
            if(estado == 'All'){
                //--Todas las ventas con flete
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, v.fcvta_observacion observ, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete > 0 and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else if(estado == 'Pendientes'){
                //--Todas las ventas con flete pendiente
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 1 and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else if(estado == 'Cerrados'){
                //--Todas las ventas con flete cerrado
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 2 and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else{
                //--Todas las ventas con flete cancelado
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 3 and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }
        }else{
            /** Cliente específico */
            if(estado == 'All'){
                //--Todas las ventas con flete
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete > 0 and v.fccl_id = `+fccl_id+` and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else if(estado == 'Pendientes'){
                //--Todas las ventas con flete pendiente
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 1 and v.fccl_id = `+fccl_id+` and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else if(estado == 'Cerrados'){
                //--Todas las ventas con flete cerrado
                query=`
                SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 2 and v.fccl_id = `+fccl_id+` and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                `;  
            }else{
                 //--Todas las ventas con flete cancelado
                 query=`
                 SELECT v.fcvta_id idVenta, v.fcvta_fecha Fecha, v.fcvta_fecha_flete Fechaf, c.fccl_nombre_completo Cliente, c.fccl_direccion_envio Direccion, case when v.fcvta_flete = 1 then 'Pendiente' when v.fcvta_flete = 2 then 'Cerrado' Else 'Cancelado' end Estado 
                 FROM fc_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id inner join fc_usuarios u on v.fcus_id=u.fcus_id Where v.fcvta_flete = 3 and v.fccl_id = `+fccl_id+` and u.fcsu_id=`+idsuc+` Order by v.fcvta_id desc
                 `;  
            }
        }   
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar venta con flete!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                });  
            }     
        });
    },
    editflete: (req, res) => {
        let idv = req.params.id;
        let tpv = req.params.tp;
        let query='';

        if(tpv == 'C'){
            //--Cerrar venta con flete
            query = 'Update fc_ventas Set fcvta_flete=2, fcvta_fecha_flete=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?;';
        }else{
            //--Cancelar venta con flete
            query = 'Update fc_ventas Set fcvta_flete=3, fcvta_fecha_flete=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id=?;';
        }
        mysqlConnection.query(query, [idv], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al editar venta con flete!"
                })  
            }
            return res.status(200).send({
                status: "Success"
            });
        });
    },
    stockReal: (req, res) => {
        let idpro = req.params.id;
        let idalm = req.params.ida;
  
        mysqlConnection.query("Select fcpa_cantidad cant from fc_det_prod_almacen where fcpr_id="+idpro+" and fcal_id="+idalm+" and fcpa_estado='Habilitado'", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar stock por producto por almacen!"
                })  
            }
            var stockp=0, stockd=0;
            
            let datap = parseFloat(rows[0].cant);
            if(datap){
                stockp = datap;
            }else{
                stockp=0;
            }
            mysqlConnection.query("select SUM(d.fcdv_cantidad) cpro from fc_ventas v inner join fc_det_ventas d on v.fcvta_id=d.fcvta_id where d.fcpr_id="+idpro+" and d.fcal_id="+idalm+" and v.fcvta_estado=1", (err, rowsd)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al consultar producto pendiente de entregar en despacho!"
                    })  
                }
                let datac = parseFloat(rowsd[0].cpro)
                if(datac){
                    stockd = datac;
                }else{
                    stockd=0;
                }
                
                let stockds = stockp - stockd;

                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    stock: stockds
                });
            });
        });
    },
    rptvta: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        //console.log('params: ' + JSON.stringify(params))
        let query="";
        //-- Crear objeto de venta
        const {tipo, cliente, cajero, vendedor, fccl_id, fcus_id, idcajero, fechai, fechaf, vestado, idsuc, vfactura, fcvta_id} = params;
        
        if(vfactura == 'Específico'){
            query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
            case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
            where u.fcsu_id=`+idsuc+` and v.fcvta_id=`+fcvta_id+`;`;
        }else{
            if(tipo == 'Contado'){
                //--Contado---
                if(cliente == 'All'){
                    //--Todos los clientes
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`; 
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id = `+fccl_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fcvta_estado=`+vestado+` and v.fccl_id = `+fccl_id+` order by v.fcvta_id desc;`; 
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }else{
                    //--Cliente específico
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico'
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Cobrada' when v.fcvta_estado=3 then 'Cancelada' else 'Devuelta' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Contado' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }
            }else if(tipo == 'Crédito'){
                //--Crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }else{
                    //--Cliente específico
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{  
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` and v.fccl_id=`+fccl_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_tipo = 'Crédito' and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }
            }else{
                //--Contado/Crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }else{
                    //--Cliente específico
                    if(cajero == 'All'){
                        //--Todos los cajeros
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }else{
                        //--Cajero específico
                        if(vendedor == 'All'){
                            //--Todos los vendedores
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }else{
                            //--Vendedor específico
                            if(vestado == 'All'){
                                //--Cualquier estado--
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` order by v.fcvta_id desc;`;
                            }else{
                                //--Estado específico
                                query=`Select v.fcvta_id idv, date(v.fcvta_fecha) fecha, c.fccl_nombre_completo cliente, v.fcvta_tipo tipov, v.fcvta_subtotal subt, v.fcvta_isv isv, v.fcvta_total total, v.fcvta_descuento descto, case when v.id_cajero=0 then 'N/A' else (select fcus_nombre from fc_usuarios where fcus_id=v.id_cajero) end cajero, (select fcus_nombre from fc_usuarios where fcus_id = u.fcus_id) vendedor, case when v.fctp_id is not null then (select fctp_nombre from fc_tipos where fctp_id = v.fctp_id) else 'Efectivo' end tpago, case when v.fcvta_flete = 0 then 'No' else 'Si' end flete, 
                                case when v.fcvta_estado=1 then 'Registrada' when v.fcvta_estado=2 and v.fcvta_tipo='Contado' then 'Cobrada' when v.fcvta_estado=2 and v.fcvta_tipo='Crédito' then 'Pendiente Pago' when v.fcvta_estado=3 then 'Cancelada' when v.fcvta_estado=4 then 'Devuelta' else 'Cobrada' end estado, concat('L. ', format(v.fcvta_descuento,2)) vdescto, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot from fc_ventas v inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id 
                                where u.fcsu_id=`+idsuc+` and date(fcvta_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and v.fccl_id=`+fccl_id+` and v.id_cajero=`+idcajero+` and v.fcus_id = `+fcus_id+` and v.fcvta_estado=`+vestado+` order by v.fcvta_id desc;`;
                            }
                        }
                    }
                }
            }
        }
        //console.log('query sale: ' + query)
        mysqlConnection.query(query, (err, rows)=>{
            if(err){
               // console.log('rpt venta: ' + err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al generar reporte de ventas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },
    //--Listar detalle de devoluciones de venta--
    showrptdv: (req, res) => {
        const params = req.body;

        //-- Crear objeto de venta
        const {fechai, fechaf, fccl_id} = params;

        let query="";
        if(fccl_id == 0){
            query="Select d.fcrv_id ID_DEV, v.fcvta_id ID_FACT, d.fcrv_fecha FECHA_DEV, v.fcvta_fecha FECHA_FACT, c.fccl_nombre_completo CLIENTE, d.fcrv_valor TOTAL_DEV, d.fcrv_estado ESTADO, case when d.fcrv_user_pago is Null or d.fcrv_user_pago = '' Then 'N/A' else u.fcus_nombre End USUARIO from fc_dev_ventas d Inner Join fc_ventas v On d.fcvta_id=v.fcvta_id Inner Join fc_clientes c On v.fccl_id=c.fccl_id left Join fc_usuarios u On d.fcrv_user_pago=u.fcus_id Where date(v.fcvta_fecha) Between date('"+fechai+"') And date('"+fechaf+"') Order By d.fcrv_fecha desc;";
        }else{
            query="Select d.fcrv_id ID_DEV, v.fcvta_id ID_FACT, d.fcrv_fecha FECHA_DEV, v.fcvta_fecha FECHA_FACT, c.fccl_nombre_completo CLIENTE, d.fcrv_valor TOTAL_DEV, d.fcrv_estado ESTADO, case when d.fcrv_user_pago is Null or d.fcrv_user_pago = '' Then 'N/A' else u.fcus_nombre End USUARIO from fc_dev_ventas d Inner Join fc_ventas v On d.fcvta_id=v.fcvta_id Inner Join fc_clientes c On v.fccl_id=c.fccl_id left Join fc_usuarios u On d.fcrv_user_pago=u.fcus_id Where date(v.fcvta_fecha) Between date('"+fechai+"') And date('"+fechaf+"') and v.fccl_id ="+fccl_id+" Order By d.fcrv_fecha desc;";
        }
        
		mysqlConnection.query(query, (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar devoluciones de ventas!"
                })  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Revisar ventas al crédito sin cobrar del dia actual
    cierrecred: (req, res) => {
        mysqlConnection.query("Select * From fc_ventas Where fcvta_estado=1 and fcvta_tipo='Crédito' and DATE(fcvta_fecha)=DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) Order By fcvta_id;", (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar devoluciones de ventas!"
                })  
            }

            if(rows.length > 0){
                let idvta=0, totalv=0, idcli=0;
                /**Recorrer facturas al crédito no cobradas */
                rows.map((regc)=>{
                    idvta  = parseInt(regc.fcvta_id);
                    totalv = parseFloat(regc.fcvta_total);
                    idcli  = parseInt(regc.fccl_id);

                    //--Actualizar venta con estado a cancelada
                    mysqlConnection.query("Update fc_ventas Set fcvta_estado=3, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id="+idvta, (error, rows)=>{
                        if(error){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar estado de venta al crédito no cobrada!"
                            })  
                        }
                        //--Bajar el saldo actual del Cliente
                        mysqlConnection.query("Update fc_clientes Set fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccl_credito_actual=(fccl_credito_actual-"+totalv+") Where fccl_id="+idcli, (error, rows)=>{
                            if(error){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al actualizar crédito del cliente!"
                                })  
                            }
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok"
                            }); 
                        });
                    });
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Ventas al crédito pendiente de pago de cliente específico--
    showvtcredp: (req, res) => {
        let idcli = req.params.id;

		mysqlConnection.query("Select fcvta_id ID, fcvta_numero NO_FACTURA, DATE(fcvta_fecha) FECHA, fcvta_total TOTAL, DATEDIFF(DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)), DATE(fcvta_fecha_pago_credito)) ndias From fc_ventas Where fccl_id="+idcli+" and fcvta_estado=2 and fcvta_tipo='Crédito' Order By fcvta_fecha;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ventas al crédito pendientes de pago de cliente específico!"
                });  
            }

            if(rows.length > 0){
                //--Acumular total pendiente
                var vtotf=0, totfac=0;
                rows.map((vtap)=>{
                    vtotf=parseFloat(vtap.TOTAL);
                    totfac += vtotf;
                });
                mysqlConnection.query("update fc_clientes set fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccl_credito_actual="+totfac+" Where fccl_id="+idcli, (error, rowsu)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar saldo pendiente de cliente específico!"
                        });  
                    }
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        sale: rows
                    }); 
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Actualizar entrega de producto en detalle de venta--
    saventp: (req, res) => {
        const params = req.body;
        const dataProducts = params.detEntrega;
        //-- Crear objeto de venta
        const {fctr_id, fcus_id, fcem_id} = params;

        const query = `Insert Into fc_entrega_productos (fche_fecha, fche_fecha_mod, fctr_id, fcus_id, fcmt_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);`;
        const queryd = `Insert Into fc_det_entrega_productos (fcdhe_observacion, fcdhe_cant_entrega, fcdv_id, fche_id) VALUES (?, ?, ?, ?);`;
        let cpendiente=0;
         mysqlConnection.query(query, [fctr_id, fcus_id, fcem_id], (error, rows)=>{
                if(error){
                   // console.log('query: ' + query)
                    console.log('err: ' + error)
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar entrega de producto!"
                    });  
                }
                let idep = rows.insertId;
                dataProducts.forEach((detPro) => {
                    cpendiente = detPro.nwpen;
                     //--Registrar entrega de producto en detalle de entregas
                    mysqlConnection.query(queryd, [detPro.observacion, detPro.cantentrega, detPro.idetprod, idep], (error, rowsd)=>{
                        if(error){
                            //console.log('errd: ' + error)
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar detalle de entrega de producto!"
                            });  
                        }
                        if(cpendiente == 0){
                            //--Actualizar tabla detalle de ventas
                            mysqlConnection.query("Update fc_det_ventas Set fcdv_entrega='Si', fcdv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcdv_id="+detPro.idetprod, (error, rowsu)=>{
                                if(error){
                                    console.log('error al actualizar entrega de producto: ' + error) 
                                }
                            });
                        }
                    });
                });
            });
        return res.status(200).send({
            status: "Success",
            type: "Ok"
        });  
    },
    //--Ventas con producto pendiente de entrega-- 
    vta_showproent: (req, res) => {
        let idsuc = req.params.ids;

		mysqlConnection.query("Select distinct v.fcvta_id ID, v.fcvta_numero NO_FACTURA, concat('L. ', format(v.fcvta_subtotal,2)) vsub, concat('L. ', format(v.fcvta_isv,2)) visv, concat('L. ', format(v.fcvta_total,2)) vtot, concat('L. ', format(v.fcvta_descuento,2)) vdesc, date(v.fcvta_fecha) FECHA, c.fccl_nombre_completo CLIENTE, v.fcvta_tipo TIPO_VENTA, u.fcus_nombre VENDEDOR, case when v.fcvta_flete = 0 then 'No' else 'Si' end FLETE From fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id Inner Join fc_tipos t On t.fctp_id=v.fctp_id Where d.fcdv_entrega = 'No' and v.fcvta_estado in (2, 5) and u.fcsu_id="+idsuc+" order by v.fcvta_fecha desc, v.fccl_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar entrega pendiente de producto!"
                });  
            }

            if(rows.length > 0){
                /**Consultar entregas realizadas */
                mysqlConnection.query(`Select v.fcvta_id NO_FACTURA, date(v.fcvta_fecha) FECHA, c.fccl_nombre_completo CLIENTE, v.fcvta_tipo TIPO_VENTA, p.fcpr_codigo CODIGO, p.fcpr_nombre PRODUCTO, d.fcdv_cantidad CANT_FACTURADA, (select sum(fcdhe_cant_entrega) from fc_det_entrega_productos where fcdv_id=d.fcdv_id) CANT_ENTREGADA From fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id=d.fcvta_id 
                    Inner join fc_clientes c on v.fccl_id = c.fccl_id Inner Join fc_usuarios u on v.fcus_id=u.fcus_id Inner Join fc_tipos t On t.fctp_id=v.fctp_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where d.fcdv_entrega = 'No' and v.fcvta_estado in (2, 5) and u.fcsu_id=`+idsuc+` order by v.fcvta_fecha desc, v.fccl_id;`, (error, rowse)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al consultar entregas de producto!"
                        });  
                    }
                    
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        sale: rows,
                        entry: rowse
                    }); 
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Reporte de vehiculos para entrega de productos habilitados-- 
    showveh: (req, res) => {
        mysqlConnection.query("Select fctr_id id, concat(fctr_tipo,'-',fctr_marca,'-',fctr_anio) nombre From fc_vehiculos order by fctr_tipo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar vehículos habilitados!"
                });  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    vehicle: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Actualizar total puntos acumulados del cliente--
    savepto: (req, res) => {
        let idc = req.params.id;
        let tpto = req.params.tot;
        let vtpto=0;

        if(!Number.isNaN(tpto)){
            console.log('is falso')
            vtpto=0;
        }else{
            console.log('is true')
            vtpto=tpto;
        }

		mysqlConnection.query("Update fc_clientes Set fccl_puntos=(fccl_puntos+"+vtpto+"), fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+idc, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar puntos acumulados del cliente!"
                });  
            }

            return res.status(200).send({
                status: "Success",
                type: "Ok"
            });    
        });
    },
    //--Información del historico de entregas de productos--//
    histent: (req, res) => {  
        const params = req.body;

        //-- Crear objeto de venta
        const {fechai, fechaf, fccl_id, fctr_id, fcem_id, filtroc, filtrom, filtrov, filtrof, codfactura, idsuc} = params;

        let query=``;
        if(filtroc == 'All'){
            /** Todos los clientes */
            if(filtrom == 'All'){
                /** Todos los motoristas */
                if(filtrov == 'All'){
                    /** Todos los vehículos */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }else{
                    /**Vehículo específico */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }
            }else{
                /**Motorista específico */
                if(filtrov == 'All'){
                    /** Todos los vehículos */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fcmt_id=`+fcem_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fcmt_id=`+fcem_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }else{
                    /**Vehículo específico */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fcmt_id=`+fcem_id+` and e.fctr_id=`+fctr_id+` date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE e.fcmt_id=`+fcem_id+` and e.fctr_id=`+fctr_id+` date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }
            }
        }else{
            /** Cliente específico */
            if(filtrom == 'All'){
                /** Todos los motoristas */
                if(filtrov == 'All'){
                    /** Todos los vehículos */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }else{
                    /**Vehículo específico */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }
            }else{
                /**Motorista específico */
                if(filtrov == 'All'){
                    /** Todos los vehículos */
                     if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fcmt_id=`+fcem_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fcmt_id=`+fcem_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }else{
                    /**Vehículo específico */
                    if(filtrof == 'All'){
                        /** Todas las las facturas */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fcmt_id=`+fcem_id+` and e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' order by e.fche_id desc;`;
                    }else{
                        /** Factura especifica */
                        query=`Select DISTINCT e.fche_id idep, v.fcvta_id ID, e.fche_fecha FECHA_ENTREGA, c.fccl_nombre_completo CLIENTE, s.fcem_nombre_completo MOTORISTA, concat(h.fctr_tipo,'-',h.fctr_marca,'-',h.fctr_descripcion) VEHICULO From fc_entrega_productos e Inner Join fc_det_entrega_productos g on e.fche_id=g.fche_id Inner Join fc_det_ventas d on g.fcdv_id=d.fcdv_id Inner Join fc_ventas v on v.fcvta_id=d.fcvta_id Inner Join fc_clientes c On c.fccl_id=v.fccl_id Inner Join fc_vehiculos h On h.fctr_id=e.fctr_id Inner Join fc_empleados s On s.fcem_id=e.fcmt_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id WHERE v.fccl_id=`+fccl_id+` and e.fcmt_id=`+fcem_id+` and e.fctr_id=`+fctr_id+` and date(e.fche_fecha) BETWEEN '`+fechai+`' and '`+fechaf+`' and v.fcvta_id=`+codfactura+` order by e.fche_id desc;`;
                    }
                }
            }
        }  

		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar historico de entrega de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    entry: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                });  
            }     
        });
    },
    //--Liquidar una factura de crédito específica
    liqvta: (req, res) => {
        let idv = req.params.idv;
        mysqlConnection.query("Update fc_ventas Set fcvta_estado=5, fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id="+idv, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al liquidar factura de venta!"
                });  
            }

            return res.status(200).send({
                status: "Success",
                type: "Ok"
            });    
        });
    },
    rptcaja: (req, res) => {
        //-- Recoger los parámetros de la petición
        const params = req.body;
        let query="";
        //-- Crear objeto de venta
        const {idcajero, cajero, fechai, fechaf} = params;

        if(cajero == 'All'){
            //--Cierre de todos los cajeros
            query=`Select c.fccv_fecha fecha, c.fccv_total total, c.fccv_total_contado contado, c.fccv_total_credito credito, c.fccv_total_tarjetas_debito tdebito, c.fccv_total_tarjetas_credito tcredito, c.fccv_total_transferencias transf, c.fccv_total_cheques cheque, c.fccv_tcompras, u.fcus_nombre usuario, j.fccj_monto cajai 
                  from fc_cierre_ventas c Inner Join fc_usuarios u on u.fcus_id=c.fcus_id Inner Join fc_caja j on c.fccj_id=j.fccj_id where date(c.fccv_fecha) Between date('`+fechai+`') And date('`+fechaf+`') order by c.fccv_fecha desc;`;
        }else{
            //--Cierre de cajero específico
             query=`Select c.fccv_fecha fecha, c.fccv_total total, c.fccv_total_contado contado, c.fccv_total_credito credito, c.fccv_total_tarjetas_debito tdebito, c.fccv_total_tarjetas_credito tcredito, c.fccv_total_transferencias transf, c.fccv_total_cheques cheque, c.fccv_tcompras, u.fcus_nombre usuario, j.fccj_monto cajai 
                  from fc_cierre_ventas c Inner Join fc_usuarios u on u.fcus_id=c.fcus_id Inner Join fc_caja j on c.fccj_id=j.fccj_id where date(c.fccv_fecha) Between date('`+fechai+`') And date('`+fechaf+`') and c.fcus_id=`+idcajero+` order by c.fccv_fecha desc;`;
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar cierres de caja!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },
    //--Consultar detalle de entrega de productos por numero de factura de venta
    detEntp: (req, res) => {
        let idv = req.params.idv;
        let iden = req.params.iden;

        //--Obtener resumen de entregas de productos por número de factura
        mysqlConnection.query(`Select p.fcpr_codigo Codigo, p.fcpr_nombre Producto, v.fcdv_cantidad CantF, SUM(e.fcdhe_cant_entrega) Tentrega 
            From fc_det_entrega_productos e Inner Join fc_det_ventas v On e.fcdv_id=v.fcdv_id Inner Join fc_productos p On v.fcpr_id=p.fcpr_id
            Where v.fcvta_id=`+idv+` Group By p.fcpr_codigo, p.fcpr_nombre, v.fcdv_cantidad Order by p.fcpr_nombre;`, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar resumen de entrega de productos!"
                });  
            }
            if(rows.length > 0){
                //--Obtener resumen de entregas de productos por número de factura
                mysqlConnection.query(`Select p.fcpr_codigo Codigo, p.fcpr_nombre Producto, e.fcdhe_cant_entrega CantE, a.fcal_nombre Almacen 
                    From fc_det_entrega_productos e Inner Join fc_det_ventas v On e.fcdv_id=v.fcdv_id Inner Join fc_productos p On v.fcpr_id=p.fcpr_id
                    Inner Join fc_almacenes a On a.fcal_id=v.fcal_id
                    Where e.fche_id=`+iden+` Order by p.fcpr_nombre;`, (error, rowsd)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al consultar detalle de entrega de productos!"
                        });  
                    }
                    if(rows.length > 0){
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok",
                            entry: rows,
                            entryd: rowsd
                        });  
                    }else{
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok",
                            entry: rows
                        }); 
                    }
                });
            }else{
                    return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }  
        });
    },
    //--Consultar detalle de ventas que estan actualmente como entregadas
    setent: (req, res) => {  
        const params = req.body;

        //-- Crear objeto de venta
        const {numfactura} = params;
       
        mysqlConnection.query("Select d.fcdv_id idv, p.fcpr_codigo Codigo, p.fcpr_nombre Producto, d.fcdv_cantidad Cant From fc_det_ventas d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where d.fcvta_id="+numfactura+" and d.fcdv_entrega='Si' and d.fcdv_id Not In (Select fcdv_id From fc_det_entrega_productos Where fcdv_id=d.fcdv_id) Order By p.fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar detalle de venta!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },
    updentp: (req, res) => {  
        let idv = req.params.idv;

        mysqlConnection.query("Update fc_det_ventas Set fcdv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcdv_entrega='No' Where fcdv_id="+idv+";", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar detalle de venta!"
                });  
            }
            return res.status(200).send({
                status: "Success"
            });
        });

    },
    /**TOP 100 ventas de productos */
    topvprod: (req, res) => {  
        let fhi = req.params.fhi;
        let fhf = req.params.fhf;

        mysqlConnection.query("Select p.fcpr_codigo codigo, p.fcpr_nombre producto, sum(d.fcdv_importe) total from fc_det_ventas d inner join fc_ventas v on d.fcvta_id=v.fcvta_id inner join fc_productos p on p.fcpr_id=d.fcpr_id where v.fcvta_estado in (2,5) and date(v.fcvta_fecha) between '"+fhi+"' and '"+fhf+"' and d.fcdv_entrega != 'De' group by p.fcpr_codigo, p.fcpr_nombre order by total desc limit 100;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar top 100 venta de productos!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },

    rptvtautil: (req, res) => {  
        const params = req.body;

        //-- Crear objeto de venta
        const {fechai, fechaf} = params;
       console.log('fechai: ' + fechai)
       console.log('fechaf: ' + fechaf)
       
        mysqlConnection.query(`
        Select v.fcvta_id NO, DATE_FORMAT(v.fcvta_fecha, '%d-%m-%y') FECHA, UPPER(c.fccl_nombre_completo) CLIENTE, p.fcpr_codigo CODIGO, UPPER(p.fcpr_nombre) DESCRIPCION, d.fcdv_cantidad CANT, (d.fcdv_precio_costo * 1.15) COSTO_NETO, d.fcdv_precio_ventaf PRECIO, d.fcdv_importe IMPORTE, (d.fcdv_cantidad * (d.fcdv_precio_ventaf - (d.fcdv_precio_costo *1.15))) UTILIDAD from fc_ventas v inner join fc_det_ventas d on v.fcvta_id=d.fcvta_id inner join fc_productos p on p.fcpr_id=d.fcpr_id inner join fc_clientes c on v.fccl_id=c.fccl_id
        where date(fcvta_fecha) between '`+fechai+`' and '`+fechaf+`' and v.fcvta_estado in (2,5) order by v.fcvta_fecha;`, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar detalle de ventas y utilidad!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },

    /**acumulado de ventas por produtos */
    acumvprod: (req, res) => {  
        let fhi = req.params.fhi;
        let fhf = req.params.fhf;

        mysqlConnection.query(`Select  (SUBSTR( p.fcpr_nombre, 1, 50)) producto, sum(d.fcdv_importe) total from fc_det_ventas d inner join fc_ventas v on d.fcvta_id=v.fcvta_id inner join fc_productos p on p.fcpr_id=d.fcpr_id 
            where date(v.fcvta_fecha) between '`+fhi+`' and '`+fhf+`' and d.fcdv_entrega != 'De' group by p.fcpr_nombre order by total desc;`, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar acumulado de venta de productos!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },
    /**Reporte de ventas detallado por fecha */
    vtadet: (req, res) => {  
        let fhi = req.params.fhi;
        let fhf = req.params.fhf;

        mysqlConnection.query(`
        SELECT v.fcvta_id ID, DATE_FORMAT(v.fcvta_fecha, '%d-%m-%Y') FECHA, c.fccl_nombre_completo CLIENTE, v.fcvta_subtotal SUBTOTAL, v.fcvta_isv ISV, v.fcvta_total TOTAL, p.fcpr_codigo CODIGO, p.fcpr_nombre PRODUCTO, d.fcdv_cantidad CANTIDAD, d.fcdv_precio_ventaf PRECIO, d.fcdv_importe IMPORTE  FROM fc_ventas v inner join fc_det_ventas d on v.fcvta_id=d.fcvta_id inner join fc_productos p on d.fcpr_id=p.fcpr_id inner join fc_clientes c on c.fccl_id=v.fccl_id
        where date(v.fcvta_fecha) between date('`+fhi+`') and date('`+fhf+`') and d.fcdv_entrega != 'De' order by v.fcvta_id;`, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar ventas detallladas de productos!"
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });    
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    }
}

module.exports = controller;