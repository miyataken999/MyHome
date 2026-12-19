<?php
			$optionsArray = array(
	'fields' => array(
		'gridFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'gss_url',
			'gas_script_id',
			'site_url',
			'colab_notebook_url',
			'data_table_name',
			'bpms_json',
			'ui_meta_json',
			'mermaid_flow',
			'default_sql',
			'plugin_html_name',
			'status',
			'updated_at' 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			'app_id' => array( 
				'import_field' 
			),
			'app_name' => array( 
				'import_field1' 
			),
			'tab_label' => array( 
				'import_field2' 
			),
			'owner_name' => array( 
				'import_field3' 
			),
			'gss_url' => array( 
				'import_field4' 
			),
			'gas_script_id' => array( 
				'import_field5' 
			),
			'site_url' => array( 
				'import_field6' 
			),
			'colab_notebook_url' => array( 
				'import_field7' 
			),
			'data_table_name' => array( 
				'import_field8' 
			),
			'bpms_json' => array( 
				'import_field9' 
			),
			'ui_meta_json' => array( 
				'import_field10' 
			),
			'mermaid_flow' => array( 
				'import_field11' 
			),
			'default_sql' => array( 
				'import_field12' 
			),
			'plugin_html_name' => array( 
				'import_field13' 
			),
			'status' => array( 
				'import_field14' 
			),
			'updated_at' => array( 
				'import_field15' 
			) 
		) 
	),
	'pageLinks' => array(
		'edit' => false,
		'add' => false,
		'view' => false,
		'print' => false 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'supertop' => array( 
					 
				),
				'top' => array( 
					'import_header' 
				),
				'grid' => array( 
					'import_field',
					'import_field1',
					'import_field2',
					'import_field3',
					'import_field4',
					'import_field5',
					'import_field6',
					'import_field7',
					'import_field8',
					'import_field9',
					'import_field10',
					'import_field11',
					'import_field12',
					'import_field13',
					'import_field14',
					'import_field15' 
				) 
			),
			'formXtTags' => array(
				'supertop' => array( 
					 
				) 
			),
			'itemForms' => array(
				'import_header' => 'top',
				'import_field' => 'grid',
				'import_field1' => 'grid',
				'import_field2' => 'grid',
				'import_field3' => 'grid',
				'import_field4' => 'grid',
				'import_field5' => 'grid',
				'import_field6' => 'grid',
				'import_field7' => 'grid',
				'import_field8' => 'grid',
				'import_field9' => 'grid',
				'import_field10' => 'grid',
				'import_field11' => 'grid',
				'import_field12' => 'grid',
				'import_field13' => 'grid',
				'import_field14' => 'grid',
				'import_field15' => 'grid' 
			),
			'itemLocations' => array(
				 
			),
			'itemVisiblity' => array(
				 
			) 
		),
		'itemsByType' => array(
			'import_header' => array( 
				'import_header' 
			),
			'import_field' => array( 
				'import_field',
				'import_field1',
				'import_field2',
				'import_field3',
				'import_field4',
				'import_field5',
				'import_field6',
				'import_field7',
				'import_field8',
				'import_field9',
				'import_field10',
				'import_field11',
				'import_field12',
				'import_field13',
				'import_field14',
				'import_field15' 
			) 
		),
		'cellMaps' => array(
			 
		) 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'import',
	'type' => 'import',
	'layoutId' => 'first',
	'disabled' => false,
	'default' => 0,
	'forms' => array(
		'supertop' => array(
			'modelId' => 'panel-top',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'top' => array(
			'modelId' => 'import-header',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'import_header' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'import-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'import_field',
						'import_field1',
						'import_field2',
						'import_field3',
						'import_field4',
						'import_field5',
						'import_field6',
						'import_field7',
						'import_field8',
						'import_field9',
						'import_field10',
						'import_field11',
						'import_field12',
						'import_field13',
						'import_field14',
						'import_field15' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'import_header' => array(
			'type' => 'import_header' 
		),
		'import_field' => array(
			'field' => 'app_id',
			'type' => 'import_field' 
		),
		'import_field1' => array(
			'field' => 'app_name',
			'type' => 'import_field' 
		),
		'import_field2' => array(
			'field' => 'tab_label',
			'type' => 'import_field' 
		),
		'import_field3' => array(
			'field' => 'owner_name',
			'type' => 'import_field' 
		),
		'import_field4' => array(
			'field' => 'gss_url',
			'type' => 'import_field' 
		),
		'import_field5' => array(
			'field' => 'gas_script_id',
			'type' => 'import_field' 
		),
		'import_field6' => array(
			'field' => 'site_url',
			'type' => 'import_field' 
		),
		'import_field7' => array(
			'field' => 'colab_notebook_url',
			'type' => 'import_field' 
		),
		'import_field8' => array(
			'field' => 'data_table_name',
			'type' => 'import_field' 
		),
		'import_field9' => array(
			'field' => 'bpms_json',
			'type' => 'import_field' 
		),
		'import_field10' => array(
			'field' => 'ui_meta_json',
			'type' => 'import_field' 
		),
		'import_field11' => array(
			'field' => 'mermaid_flow',
			'type' => 'import_field' 
		),
		'import_field12' => array(
			'field' => 'default_sql',
			'type' => 'import_field' 
		),
		'import_field13' => array(
			'field' => 'plugin_html_name',
			'type' => 'import_field' 
		),
		'import_field14' => array(
			'field' => 'status',
			'type' => 'import_field' 
		),
		'import_field15' => array(
			'field' => 'updated_at',
			'type' => 'import_field' 
		) 
	),
	'version' => 13,
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>